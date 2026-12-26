// Les trois outils d'administration des sons par la porte MCP (kanevas-sons-mcp-administration : B-140, AD-sons-6, AD-sons-8,
// AD-sons-mcp-1), écrits depuis le critère de sortie de la fiche.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'mcp-sons-admin-'));
delete process.env.DB_PATH;

const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { monterInstance } = await import('./monde-routes-instance.js');
const { trouverCompte } = await import('../services/comptes.js');
const { deposerSon, modifierSon, retirerDeBibliotheque } = await import('../services/sons.js');
const { catalogueDe } = await import('../services/assistant/catalogue.js');
type Any = Record<string, any>;
type Cli = InstanceType<typeof Client>;

const TROIS = ['lister_sons_a_purger', 'modifier_tags_sons', 'purger_sons'];
const MP3 = (n: number) => Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, n)]);

async function monde() {
  const app = await monterInstance();
  await app.listen({ port: 0, host: '127.0.0.1' });
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'compte=admin' });
  const admin = { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  const adminId = trouverCompte(app.db, 'admin')!.id;
  const univ = (await app.inject({ method: 'POST', url: '/api/univers', headers: admin, payload: { nom: 'Lame' } })).json() as Any;
  const cle = (app.db.prepare('SELECT cle FROM univers WHERE id = ?').get(univ.id) as Any).cle as string;
  const jeton = async (niveau: string) => {
    const r = await app.inject({ method: 'POST', url: '/api/compte/jetons', headers: admin, payload: { nom: 'T', dureeJours: 30, acces: { tous: true, niveauTous: niveau } } });
    assert.equal(r.statusCode, 201, r.body);
    return r.json().valeur as string;
  };
  const client = async (valeur: string) => {
    const c = new Client({ name: 't', version: '1' });
    await c.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp/${cle}`), { requestInit: { headers: { authorization: `Bearer ${valeur}` } } }));
    return c;
  };
  const noms = async (c: Cli) => (await c.listTools()).tools.map((t) => t.name);
  const outil = async (c: Cli, name: string, args: Record<string, unknown>) => {
    const r = await c.callTool({ name, arguments: args });
    const t = (r.content as { text: string }[])[0]!.text;
    return { erreur: r.isError === true, t, code: (r.structuredContent as { code?: string } | undefined)?.code, d: r.isError ? null : JSON.parse(t) as Any };
  };
  const a = { compteId: adminId };
  const son = async (n: number, nom: string, etiquettes: Record<string, string[]> = {}) => {
    const s = await deposerSon(app.db, a, univ.id, Readable.from([MP3(n)]), nom, { type: 'fond', visibilite: 'joueurs' });
    return Object.keys(etiquettes).length ? modifierSon(app.db, a, univ.id, s.cle, { version: s.version, etiquettes }) : s;
  };
  const orphelin = async (n: number, nom: string) => {
    const s = await son(n, nom);
    retirerDeBibliotheque(app.db, a, univ.id, s.cle);
    return `son:${app.db.prepare('SELECT id FROM sons WHERE cle = ?').pluck().get(s.cle) as number}`;
  };
  const nbSons = () => app.db.prepare('SELECT COUNT(*) FROM sons').pluck().get() as number;
  return { app, admin, adminId, univ, cle, jeton, client, noms, outil, son, orphelin, nbSons, a };
}

test('catalogue : les trois outils pour administrateur seulement ; ecriture et lecture ne les voient pas ; l’appel par le nom : niveau_insuffisant / lecture_seule', async () => {
  const w = await monde();
  try {
    const adm = await w.client(await w.jeton('administrateur'));
    const ecr = await w.client(await w.jeton('ecriture'));
    const lec = await w.client(await w.jeton('lecture'));
    for (const t of TROIS) assert.ok((await w.noms(adm)).includes(t), t);
    // administrateur garde tous les outils d'écriture
    assert.ok((await w.noms(adm)).includes('deposer_son'));
    for (const c of [ecr, lec]) for (const t of TROIS) assert.ok(!(await w.noms(c)).includes(t), t);
    const avant = w.nbSons();
    const o = await w.orphelin(1, 'Un');
    const args: Record<string, Record<string, unknown>> = {
      modifier_tags_sons: { action: 'ajouter', nom: 'Interdit' }, lister_sons_a_purger: {}, purger_sons: { ids: [o] },
    };
    for (const t of TROIS) {
      const e = await w.outil(ecr, t, args[t]!);
      assert.equal(e.erreur, true, t);
      assert.equal(e.code, 'niveau_insuffisant', `${t} ecriture: ${e.t}`);
      const l = await w.outil(lec, t, args[t]!);
      assert.equal(l.erreur, true, t);
      assert.equal(l.code, 'lecture_seule', `${t} lecture: ${l.t}`);
    }
    assert.equal(w.nbSons(), avant + 1, 'rien effacé');
    assert.equal(w.app.db.prepare("SELECT COUNT(*) FROM sons_categories WHERE nom = 'Interdit'").pluck().get(), 0);
  } finally { await w.app.close(); }
});

test('assistant : aucun des trois dans le catalogue, appel par le nom introuvable ; la porte mcp en ecriture non plus', async () => {
  const w = await monde();
  try {
    const noms = (o: Any) => catalogueDe(w.app.db, w.adminId, w.univ.id, o).outils.map((x) => x.nom);
    for (const t of TROIS) {
      assert.ok(!noms({}).includes(t), `assistant ${t}`);
      assert.ok(!noms({ porte: 'mcp', niveau: 'ecriture' }).includes(t), `mcp ecriture ${t}`);
      assert.ok(noms({ porte: 'mcp', niveau: 'administrateur' }).includes(t), `mcp admin ${t}`);
    }
    // même avec le niveau demandé, la porte de l'assistant ne les offre pas
    for (const t of TROIS) assert.ok(!noms({ porte: 'assistant', niveau: 'administrateur' }).includes(t), `assistant+admin ${t}`);
    const cat = catalogueDe(w.app.db, w.adminId, w.univ.id, {});
    for (const t of TROIS) assert.equal(cat.outils.find((x) => x.nom === t), undefined);
  } finally { await w.app.close(); }
});

test('compte déchu : le jeton administrateur retombe à ecriture et perd les trois à l’appel suivant', async () => {
  const w = await monde();
  try {
    const c = await w.client(await w.jeton('administrateur'));
    const o = await w.orphelin(2, 'Deux');
    assert.ok((await w.noms(c)).includes('purger_sons'));
    w.app.db.prepare('UPDATE comptes SET admin_vu_le = NULL WHERE id = ?').run(w.adminId);
    const apres = await w.noms(c);
    for (const t of TROIS) assert.ok(!apres.includes(t), t);
    assert.ok(apres.includes('deposer_son'), 'ecriture gardé');
    const r = await w.outil(c, 'purger_sons', { ids: [o] });
    assert.equal(r.erreur, true);
    assert.equal(r.code, 'niveau_insuffisant');
    assert.equal(w.app.db.prepare('SELECT COUNT(*) FROM sons').pluck().get(), 1);
  } finally { await w.app.close(); }
});

test('purger_sons : efface les deux orphelins nommés, pas le troisième ; refuse vide, tout, joker, clé, trop nombreux — sans effet', async () => {
  const w = await monde();
  try {
    const c = await w.client(await w.jeton('administrateur'));
    const ids = [await w.orphelin(11, 'Un'), await w.orphelin(12, 'Deux'), await w.orphelin(13, 'Trois')];
    const liste = await w.outil(c, 'lister_sons_a_purger', {});
    assert.equal(liste.erreur, false, liste.t);
    for (const i of ids) assert.ok((liste.d.lignes as Any[]).some((l) => l.id === i), i);
    const avant = w.nbSons();
    const refus: Array<Record<string, unknown>> = [{}, { ids: [] }, { ids: ['tout'] }, { ids: ['*'] }, { ids: ['all'] }, { ids: ['son:abc'] },
      { ids: [ids[0]], tout: true }, { tout: true }, { ids: Array.from({ length: 101 }, (_, i) => `son:${i + 1}`) }, { ids: ids[0] },
      { ids: ['son:999999'] }];
    for (const a of refus) {
      const r = await w.outil(c, 'purger_sons', a);
      assert.equal(r.erreur, true, JSON.stringify(a).slice(0, 50));
      assert.equal(w.nbSons(), avant, `rien effacé : ${JSON.stringify(a).slice(0, 50)}`);
    }
    const r = await w.outil(c, 'purger_sons', { ids: [ids[0], ids[1]] });
    assert.equal(r.erreur, false, r.t);
    assert.deepEqual(r.d.effaces, [ids[0], ids[1]]);
    assert.equal(w.nbSons(), avant - 2);
    assert.ok(w.app.db.prepare('SELECT 1 FROM sons WHERE id = ?').get(Number(ids[2]!.slice(4))), 'le troisième reste');
    // un son tenu par une bibliothèque n'est pas purgeable
    const tenu = await w.son(20, 'Tenu');
    const idTenu = w.app.db.prepare('SELECT id FROM sons WHERE cle = ?').pluck().get(tenu.cle) as number;
    const rt = await w.outil(c, 'purger_sons', { ids: [`son:${idTenu}`] });
    assert.ok(w.app.db.prepare('SELECT 1 FROM sons WHERE id = ?').get(idTenu), 'son tenu intact');
    assert.ok(rt.erreur || (rt.d!.effaces as string[]).length === 0);
  } finally { await w.app.close(); }
});

test('modifier_tags_sons : compter rend le compte, un renommage nommé change les sons, retirer exige le compte affiché', async () => {
  const w = await monde();
  try {
    const c = await w.client(await w.jeton('administrateur'));
    const cats = (await w.app.inject({ method: 'GET', url: '/api/instance/sons/categories', headers: w.admin })).json().categories as Any[];
    const genre = cats.find((x) => x.nom === 'Genre')!;
    const cree = await w.outil(c, 'modifier_tags_sons', { action: 'ajouter', categorieId: genre.id, nom: 'Epique' });
    assert.equal(cree.erreur, false, cree.t);
    const valeur = { id: cree.d.id as number, nom: 'Epique' };
    await w.son(31, 'A', { Genre: [valeur.nom] });
    await w.son(32, 'B', { Genre: [valeur.nom] });
    await w.son(33, 'C');
    const n1 = await w.outil(c, 'modifier_tags_sons', { action: 'compter', valeurId: valeur.id });
    assert.equal(n1.erreur, false, n1.t);
    assert.equal(n1.d.sons, 2);
    const nc = await w.outil(c, 'modifier_tags_sons', { action: 'compter', categorieId: genre.id });
    assert.equal(nc.d.sons, 2);
    assert.equal(nc.d.valeurs, (genre.valeurs as Any[]).length + 1);
    // renommage
    const rn = await w.outil(c, 'modifier_tags_sons', { action: 'renommer', valeurId: valeur.id, nom: 'Nouveau nom' });
    assert.equal(rn.erreur, false, rn.t);
    assert.equal(w.app.db.prepare('SELECT nom FROM sons_valeurs WHERE id = ?').pluck().get(valeur.id), 'Nouveau nom');
    assert.equal((await w.outil(c, 'modifier_tags_sons', { action: 'compter', valeurId: valeur.id })).d.sons, 2, 'les sons suivent');
    // ajout
    const aj = await w.outil(c, 'modifier_tags_sons', { action: 'ajouter', categorieId: genre.id, nom: 'Inédit' });
    assert.equal(aj.erreur, false, aj.t);
    assert.equal(w.app.db.prepare('SELECT COUNT(*) FROM sons_valeurs WHERE nom = ?').pluck().get('Inédit'), 1);
    // retrait : sans compte, compte faux, puis le bon
    const sans = await w.outil(c, 'modifier_tags_sons', { action: 'retirer', valeurId: valeur.id });
    assert.equal(sans.erreur, true);
    const faux = await w.outil(c, 'modifier_tags_sons', { action: 'retirer', valeurId: valeur.id, compte: 1 });
    assert.equal(faux.erreur, true);
    assert.equal(faux.code, 'compte_change');
    assert.ok(w.app.db.prepare('SELECT 1 FROM sons_valeurs WHERE id = ?').get(valeur.id));
    // deux cibles, aucune cible, paramètre en trop, valeur inconnue
    for (const a of [{ action: 'compter' }, { action: 'compter', valeurId: valeur.id, categorieId: genre.id }, { action: 'compter', valeurId: valeur.id, chemin: '/etc' },
      { action: 'tout' }, { action: 'renommer', valeurId: valeur.id }]) {
      assert.equal((await w.outil(c, 'modifier_tags_sons', a)).erreur, true, JSON.stringify(a));
    }
    assert.equal((await w.outil(c, 'modifier_tags_sons', { action: 'compter', valeurId: 999999 })).erreur, true);
    const nbSons = w.nbSons();
    const ok = await w.outil(c, 'modifier_tags_sons', { action: 'retirer', valeurId: valeur.id, compte: 2 });
    assert.equal(ok.erreur, false, ok.t);
    assert.equal(w.app.db.prepare('SELECT COUNT(*) FROM sons_valeurs WHERE id = ?').pluck().get(valeur.id), 0);
    assert.equal(w.nbSons(), nbSons, 'retirer une étiquette ne supprime aucun son');
  } finally { await w.app.close(); }
});
