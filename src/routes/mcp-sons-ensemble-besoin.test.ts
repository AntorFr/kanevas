// Porte MCP des sons (kanevas-sons-mcp : B-140, P-32 (3), P-36), écrite depuis la fiche (« Livre », critère de sortie),
// docs/parcours.md et docs/mcp.md, sans lire le diff : vrai client MCP, vrais jetons, base et droits réels, mode bouchon
// (seule la connexion change). Les attendus sont des littéraux du besoin. Aucun écran : la porte est le point d'entrée.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'mcp-sons-ensemble-'));
delete process.env.DB_PATH;

const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { monterInstance } = await import('./monde-routes-instance.js');
const { semerMondeApi } = await import('./monde-routes-instance.js');
const { creerJeton } = await import('../services/jetons.js');
const { trouverCompte } = await import('../services/comptes.js');
const { cleDeUnivers } = await import('../services/cles.js');
type Any = Record<string, any>;
type Cli = InstanceType<typeof Client>;
type H = Record<string, string>;

const ogg = (n: number) => { const b = Buffer.alloc(900, n); Buffer.from('OggS').copy(b); return b.toString('base64'); };
const ECRITURE_SONS = ['deposer_son', 'remplacer_fichier_son', 'importer_son', 'modifier_son', 'retirer_son', 'placer_son'];
const ADMIN_SONS = ['lister_sons_a_purger', 'modifier_tags_sons', 'purger_sons'];

async function monde() {
  const app = await monterInstance();
  semerMondeApi(app.db);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  const co = async (compte: string): Promise<H> => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  };
  const antor = await co('antor');
  await co('lea');
  const admin = await co('admin');
  const uid = (nom: string) => (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get(nom) as { id: number }).id;
  const u = uid("Lame d'Ébène");
  const k = uid('Essai Kanka');
  const cleU = cleDeUnivers(app.db, u)!;
  const cleK = cleDeUnivers(app.db, k)!;
  const jeton = (compte: string, acces: unknown) => creerJeton(app.db, trouverCompte(app.db, compte)!.id, { nom: 'Agent', dureeJours: 30, acces } as never, app.horloge()).valeur;
  const jetonAdmin = async (niveau: string) => {
    const r = await app.inject({ method: 'POST', url: '/api/compte/jetons', headers: admin, payload: { nom: 'T', dureeJours: 30, acces: { tous: true, niveauTous: niveau } } });
    assert.equal(r.statusCode, 201, r.body);
    return r.json().valeur as string;
  };
  const client = async (chemin: string, valeur: string) => {
    const c = new Client({ name: 't', version: '1' });
    await c.connect(new StreamableHTTPClientTransport(new URL(base + chemin), { requestInit: { headers: { authorization: `Bearer ${valeur}` } } }));
    return c;
  };
  const noms = async (c: Cli) => (await c.listTools()).tools.map((t) => t.name);
  const outil = async (c: Cli, name: string, args: Record<string, unknown> = {}) => {
    const r = await c.callTool({ name, arguments: args });
    const t = (r.content as { text: string }[])[0]!.text;
    return { erreur: r.isError === true, t, code: (r.structuredContent as { code?: string } | undefined)?.code, d: r.isError ? ({} as Any) : (JSON.parse(t) as Any) };
  };
  // un son déposé par l'écran (route HTTP) dans la bibliothèque de l'univers « Essai Kanka », visible dans la globale
  const deposeK = async (nom: string, graine: number) => {
    const b = Buffer.from(ogg(graine), 'base64');
    const r = await app.inject({ method: 'POST', url: `/api/univers/${k}/sons?nom=${encodeURIComponent(nom)}&type=fond&visibilite=joueurs`, headers: { ...antor, 'content-type': 'application/octet-stream' }, payload: b });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as { cle: string };
  };
  const scenario = async (titre: string, scenes: string[]) => {
    const r = await app.inject({ method: 'POST', url: `/api/univers/${u}/fiches`, headers: antor, payload: { type: 'aventure', titre, sections: scenes.map((s) => ({ titre: s, joueursLisent: true })) } });
    assert.equal(r.statusCode, 201, r.body);
    const f = (await app.inject({ method: 'GET', url: `/api/univers/${u}/fiches/${r.json().id}`, headers: antor })).json();
    return { id: f.id as number, sections: (f.sections as { id: number }[]).map((s) => s.id) };
  };
  // ce que la fiche montre sous la section (la porte de l'écran), pas la table
  const lignesPlacees = async (fiche: number, section: number) => {
    const f = (await app.inject({ method: 'GET', url: `/api/univers/${u}/fiches/${fiche}`, headers: antor })).json();
    return (f.sections as { id: number; sons: unknown[] }[]).find((x) => x.id === section)!.sons.length;
  };
  const nbSons = () => app.db.prepare('SELECT COUNT(*) FROM sons').pluck().get() as number;
  return { app, antor, admin, u, k, cleU, cleK, jeton, jetonAdmin, client, noms, outil, deposeK, scenario, lignesPlacees, nbSons };
}

test('B-140 le MJ (jeton ecriture) cherche dans la globale, importe un son, place les sons de chaque scène ; rejouer ne change rien', async () => {
  const m = await monde();
  try {
    await m.deposeK('Pluie fine', 1);
    await m.deposeK('Orage lointain', 2);
    const c = await m.client(`/mcp/${m.cleU}`, m.jeton('antor', { tous: true, niveauTous: 'ecriture' }));
    // bord : la bibliothèque de l'univers n'a encore rien
    assert.deepEqual((await m.outil(c, 'chercher_sons', { mots: 'Pluie' })).d.sons?.map((s: Any) => s.nom) ?? [], []);
    const g = await m.outil(c, 'chercher_sons', { mots: 'Pluie', portee: 'globale' });
    assert.equal(g.erreur, false, g.t);
    assert.deepEqual(g.d.sons.map((s: Any) => s.nom), ['Pluie fine']);
    const cle = g.d.sons[0].cle as string;
    const imp = await m.outil(c, 'importer_son', { son: cle });
    assert.equal(imp.erreur, false, imp.t);
    const bib = await m.outil(c, 'chercher_sons', { mots: 'Pluie' });
    assert.deepEqual(bib.d.sons.map((s: Any) => s.nom), ['Pluie fine']);
    // importer deux fois : déjà tenu, inchangé
    assert.equal((await m.outil(c, 'importer_son', { son: cle })).d.inchangee, true);
    const dep = await m.outil(c, 'deposer_son', { nom: 'Taverne', type: 'fond', base64: ogg(3) });
    assert.equal(dep.erreur, false, dep.t);
    const f = await m.scenario('Les Ombres', ['Scène 1', 'Scène 2']);
    const s1 = { fiche: f.id, sectionId: f.sections[0], sons: [{ son: cle }] };
    const s2 = { fiche: f.id, sectionId: f.sections[1], sons: [{ son: dep.d.son.cle }, { son: cle }] };
    const avant = m.nbSons();
    assert.equal((await m.outil(c, 'placer_son', s1)).d.inchangee, false);
    assert.equal((await m.outil(c, 'placer_son', s2)).d.inchangee, false);
    assert.equal(await m.lignesPlacees(f.id, f.sections[0]!), 1);
    assert.equal(await m.lignesPlacees(f.id, f.sections[1]!), 2);
    // rejeu du placement des deux scènes : aucun doublon
    assert.equal((await m.outil(c, 'placer_son', s1)).d.inchangee, true);
    assert.equal((await m.outil(c, 'placer_son', s2)).d.inchangee, true);
    assert.equal(await m.lignesPlacees(f.id, f.sections[0]!), 1);
    assert.equal(await m.lignesPlacees(f.id, f.sections[1]!), 2);
    assert.equal(m.nbSons(), avant);
    // un son vu dans la globale seulement est importé par le placement (règle 9)
    const f2 = await m.scenario('Autre', ['S']);
    const orage = (await m.outil(c, 'chercher_sons', { mots: 'Orage', portee: 'globale' })).d.sons[0].cle as string;
    const p = await m.outil(c, 'placer_son', { fiche: f2.id, sectionId: f2.sections[0], sons: [{ son: orage }] });
    assert.equal(p.erreur, false, p.t);
    assert.deepEqual((await m.outil(c, 'chercher_sons', { mots: 'Orage' })).d.sons.map((s: Any) => s.nom), ['Orage lointain']);
    await c.close();
  } finally { await m.app.close(); }
});

test('B-140 un joueur n’obtient aucun outil d’écriture de sons, et les appelant par leur nom : refus sans effet', async () => {
  const m = await monde();
  try {
    const c = await m.client(`/mcp/${m.cleU}`, m.jeton('lea', { tous: true, niveauTous: 'ecriture' }));
    const liste = await m.noms(c);
    for (const n of [...ECRITURE_SONS, ...ADMIN_SONS, 'systeme_deposer_son']) assert.ok(!liste.includes(n), n);
    for (const n of ['chercher_sons', 'lire_son', 'lister_tags_sons']) assert.ok(liste.includes(n), n);
    const avant = m.nbSons();
    const r = await m.outil(c, 'deposer_son', { nom: 'X', type: 'fond', base64: ogg(9) });
    assert.equal(r.erreur, true, r.t);
    assert.equal(m.nbSons(), avant);
    await c.close();
  } finally { await m.app.close(); }
});

test('B-140 un jeton lecture de MJ n’a aucun outil d’écriture de sons ; appelés par le nom : lecture_seule, rien n’est écrit', async () => {
  const m = await monde();
  try {
    const c = await m.client(`/mcp/${m.cleU}`, m.jeton('antor', { tous: true, niveauTous: 'lecture' }));
    const liste = await m.noms(c);
    for (const n of [...ECRITURE_SONS, ...ADMIN_SONS]) assert.ok(!liste.includes(n), n);
    const avant = m.nbSons();
    const r = await m.outil(c, 'deposer_son', { nom: 'X', type: 'fond', base64: ogg(9) });
    assert.equal(r.erreur, true);
    assert.equal(r.code, 'lecture_seule');
    assert.equal(m.nbSons(), avant);
    await c.close();
  } finally { await m.app.close(); }
});

test('P-36 les outils d’administration ne sont que dans le catalogue du jeton administrateur ; un jeton ecriture, même du compte admin, ne les a pas', async () => {
  const m = await monde();
  try {
    const ecr = await m.client('/mcp/les-cendres-de-vaelis', await m.jetonAdmin('ecriture'));
    for (const n of ADMIN_SONS) assert.ok(!(await m.noms(ecr)).includes(n), n);
    const r = await m.outil(ecr, 'purger_sons', { ids: ['son:1'] });
    assert.equal(r.erreur, true);
    assert.equal(r.code, 'niveau_insuffisant');
    const adm = await m.client('/mcp/les-cendres-de-vaelis', await m.jetonAdmin('administrateur'));
    const liste = await m.noms(adm);
    for (const n of ADMIN_SONS) assert.ok(liste.includes(n), n);
    const MJ = await m.client(`/mcp/${m.cleU}`, m.jeton('antor', { tous: true, niveauTous: 'ecriture' }));
    for (const n of ADMIN_SONS) assert.ok(!(await m.noms(MJ)).includes(n), n);
    await ecr.close(); await adm.close(); await MJ.close();
  } finally { await m.app.close(); }
});

test('P-36 purger_sons n’efface que les identifiants nommés ; sans identifiant, vide ou « tout » : refusé, rien n’est effacé', async () => {
  const m = await monde();
  try {
    const c = await m.client('/mcp/les-cendres-de-vaelis', await m.jetonAdmin('administrateur'));
    const orphelins: string[] = [];
    for (const n of [1, 2, 3]) {
      const d = await m.outil(c, 'deposer_son', { nom: `Orphelin ${n}`, type: 'fond', base64: ogg(40 + n) });
      assert.equal(d.erreur, false, d.t);
      assert.equal((await m.outil(c, 'retirer_son', { son: d.d.son.cle })).erreur, false);
    }
    const liste = await m.outil(c, 'lister_sons_a_purger');
    assert.equal(liste.erreur, false, liste.t);
    for (const l of liste.d.lignes ?? liste.d.sons ?? liste.d.elements ?? []) if (String(l.id).startsWith('son:')) orphelins.push(l.id);
    assert.equal(orphelins.length, 3, liste.t);
    const avant = m.nbSons();
    for (const args of [{}, { ids: [] }, { ids: 'tout' }, { ids: ['tout'] }, { tout: true }, { ids: ['*'] }]) {
      const r = await m.outil(c, 'purger_sons', args);
      assert.equal(r.erreur, true, JSON.stringify(args) + r.t);
      assert.equal(m.nbSons(), avant, JSON.stringify(args));
    }
    const ok = await m.outil(c, 'purger_sons', { ids: [orphelins[0]] });
    assert.equal(ok.erreur, false, ok.t);
    assert.equal(m.nbSons(), avant - 1);
    await c.close();
  } finally { await m.app.close(); }
});

test('B-140 deposer_son et remplacer_fichier_son avec un chemin de l’hôte sont refusés, rien n’est déposé', async () => {
  const m = await monde();
  try {
    const c = await m.client(`/mcp/${m.cleU}`, m.jeton('antor', { tous: true, niveauTous: 'ecriture' }));
    const avant = m.nbSons();
    for (const extra of [{ chemin: '/etc/passwd' }, { path: '/etc/passwd' }, { adresse: '/etc/passwd' }, { adresse: 'file:///etc/passwd' }]) {
      const r = await m.outil(c, 'deposer_son', { nom: 'Hôte', type: 'fond', ...extra });
      assert.equal(r.erreur, true, JSON.stringify(extra) + r.t);
    }
    assert.equal(m.nbSons(), avant);
    await c.close();
  } finally { await m.app.close(); }
});

test('B-140 un refus revient en erreur d’outil avec un code, sans écrire : placer dans une section inconnue, importer une clé inconnue', async () => {
  const m = await monde();
  try {
    const c = await m.client(`/mcp/${m.cleU}`, m.jeton('antor', { tous: true, niveauTous: 'ecriture' }));
    const f = await m.scenario('Vide', ['S']);
    const r1 = await m.outil(c, 'placer_son', { fiche: f.id, sectionId: 999999, sons: [] });
    assert.equal(r1.erreur, true, r1.t);
    const r2 = await m.outil(c, 'importer_son', { son: 'inconnue-xyz' });
    assert.equal(r2.erreur, true, r2.t);
    assert.equal(await m.lignesPlacees(f.id, f.sections[0]!), 0);
    await c.close();
  } finally { await m.app.close(); }
});
