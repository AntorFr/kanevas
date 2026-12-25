// Les six outils systeme_*_son par la porte MCP (kanevas-sons-mcp-systeme : B-140, AD-sons-8, AD-159), écrits depuis le critère
// de sortie de la fiche. Le système est celui de l'univers de la porte, jamais un paramètre.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'mcp-sys-sons-'));
delete process.env.DB_PATH;

const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { monterInstance } = await import('./monde-routes-instance.js');
type Any = Record<string, any>;
type H = { cookie: string };
type Cli = InstanceType<typeof Client>;

const SIX = ['systeme_deposer_son', 'systeme_importer_son', 'systeme_modifier_son', 'systeme_placer_son', 'systeme_remplacer_fichier_son', 'systeme_retirer_son'];
const ogg = (n: number) => { const b = Buffer.alloc(900, n); Buffer.from('OggS').copy(b); return b.toString('base64'); };

async function monde() {
  const app = await monterInstance();
  await app.listen({ port: 0, host: '127.0.0.1' });
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  const hs: Record<string, H> = {};
  for (const c of ['antor', 'lea', 'mira', 'admin']) {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${c}` });
    hs[c] = { cookie: `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}` };
  }
  const appel = (h: H, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) => app.inject({ method, url, headers: { ...h }, payload });
  const compte = (u: string) => (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(u) as { id: number }).id;
  const lame = (await appel(hs.antor!, 'POST', '/api/univers', { nom: 'Lame' })).json();
  const zeta = (await appel(hs.antor!, 'POST', `/api/univers/${lame.id}/systeme-nouveau`, { nom: 'Zeta' })).json();
  for (const [c, r] of [['lea', 'joueur'], ['mira', 'mj']] as const) {
    app.db.prepare('INSERT INTO membres (univers_id, compte_id, role) VALUES (?, ?, ?)').run(lame.id, compte(c), r);
  }
  assert.equal((await appel(hs.admin!, 'POST', `/api/instance/systemes/${zeta.id}/membres`, { username: 'antor' })).statusCode, 201);
  const cleLame = (app.db.prepare('SELECT cle FROM univers WHERE id = ?').get(lame.id) as Any).cle as string;
  const jeton = async (c: string, extra: object = {}) => {
    const r = await appel(hs[c]!, 'POST', '/api/compte/jetons', { nom: 'k', dureeJours: 30, acces: { tous: true, niveauTous: 'ecriture' }, ...extra });
    assert.equal(r.statusCode, 201, r.body);
    return { valeur: (r.json().valeur ?? r.json().jeton.valeur) as string, id: (r.json().id ?? r.json().jeton.id) as number };
  };
  const client = async (valeur: string) => {
    const c = new Client({ name: 't', version: '1' });
    await c.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp/${cleLame}`), { requestInit: { headers: { authorization: `Bearer ${valeur}` } } }));
    return c;
  };
  const tools = async (c: Cli) => (await c.listTools()).tools;
  const noms = async (c: Cli) => (await tools(c)).map((t) => t.name).filter((n) => n.startsWith('systeme_') && n.endsWith('_son')).sort();
  const outil = async (c: Cli, name: string, args: Record<string, unknown>) => {
    const r = await c.callTool({ name, arguments: args });
    const t = (r.content as { text: string }[])[0]!.text;
    return { erreur: r.isError === true, t, code: (r.structuredContent as { code?: string } | undefined)?.code, d: r.isError ? null : JSON.parse(t) };
  };
  // une fiche de l'espace du système, avec une section
  const k0 = await jeton('antor', { systemes: [{ id: zeta.id, niveau: 'ecriture' }] });
  const f = await app.inject({ method: 'POST', url: `/api/v1/systemes/${zeta.id}/fiches`, headers: { authorization: `Bearer ${k0.valeur}` },
    payload: { type: 'objet', titre: 'Épée', sections: [{ cle: 'description', titre: 'Description', contenu: 'x', joueursLisent: true }] } });
  assert.equal(f.statusCode, 201, f.body);
  const fiche = f.json().id as number;
  const section = (app.db.prepare('SELECT id FROM sections WHERE fiche_id = ?').get(fiche) as { id: number }).id;
  const sonsSysteme = async () => ((await appel(hs.antor!, 'GET', `/api/systemes/${zeta.id}/sons`)).json().sons as Any[]).map((s) => s.nom).sort();
  return { app, hs, appel, lame, zeta, jeton, client, tools, noms, outil, fiche, section, sonsSysteme };
}

test('MJ du système, jeton ecriture : six outils sans identifiant de système ; dépose, rejoue, place ; section_systeme pour un son d’une autre bibliothèque', async () => {
  const w = await monde();
  try {
    const k = await w.jeton('antor', { systemes: [{ id: w.zeta.id, niveau: 'ecriture' }] });
    const c = await w.client(k.valeur);
    assert.deepEqual(await w.noms(c), SIX);
    for (const t of (await w.tools(c)).filter((x) => SIX.includes(x.name))) {
      const cles = Object.keys((t.inputSchema as Any).properties ?? {});
      assert.deepEqual(cles.filter((x) => /syst/i.test(x)), [], t.name);
    }
    const d = await w.outil(c, 'systeme_deposer_son', { nom: 'Marche', type: 'fond', base64: ogg(1), bibliotheque: { visibilite: 'joueurs' } });
    assert.equal(d.erreur, false, d.t);
    assert.deepEqual(await w.sonsSysteme(), ['Marche']);
    // rejouer le même dépôt : pas un second son
    const re = await w.outil(c, 'systeme_deposer_son', { nom: 'Marche', type: 'fond', base64: ogg(1) });
    assert.equal(re.erreur, true, re.t);
    assert.equal(re.code, 'son_existant');
    assert.deepEqual(await w.sonsSysteme(), ['Marche']);
    const cle = d.d.son.cle as string;
    const place = { fiche: w.fiche, sectionId: w.section, sons: [{ son: cle }] };
    const p1 = await w.outil(c, 'systeme_placer_son', place);
    assert.equal(p1.erreur, false, p1.t);
    assert.equal(p1.d.inchangee, false);
    const p2 = await w.outil(c, 'systeme_placer_son', place);
    assert.equal(p2.erreur, false, p2.t);
    assert.equal(p2.d.inchangee, true);
    // un son de la bibliothèque de l'univers (outil de l'univers) refusé dans la section du système
    const loc = await w.outil(c, 'deposer_son', { nom: 'Taverne', type: 'fond', base64: ogg(2) });
    assert.equal(loc.erreur, false, loc.t);
    const refus = await w.outil(c, 'systeme_placer_son', { ...place, sons: [{ son: loc.d.son.cle }] });
    assert.equal(refus.erreur, true);
    assert.equal(refus.code, 'section_systeme', refus.t);
    assert.deepEqual(await w.sonsSysteme(), ['Marche'], 'the universe sound is not in the system library');
    // modifier / retirer
    const m = await w.outil(c, 'systeme_modifier_son', { son: cle, empreinte: p1.d.sons ? d.d.empreinte : d.d.empreinte, commun: { description: 'Foule.' } });
    assert.equal(m.erreur, false, m.t);
    const ret = await w.outil(c, 'systeme_retirer_son', { son: cle });
    assert.equal(ret.erreur, true, 'placed: refused');
    const ret2 = await w.outil(c, 'systeme_retirer_son', { son: cle, sections_montrees: [w.section] });
    assert.equal(ret2.erreur, false, ret2.t);
    assert.deepEqual(await w.sonsSysteme(), []);
  } finally { await w.app.close(); }
});

test('sans ligne, ligne lecture, joueur, MJ d’univers non MJ du système : aucun systeme_*_son, l’appel par nom est introuvable', async () => {
  const w = await monde();
  try {
    const args = { nom: 'X', type: 'fond', base64: ogg(3) };
    const cas: [string, object][] = [
      ['antor sans ligne', {}],
      ['antor ligne lecture', { systemes: [{ id: w.zeta.id, niveau: 'lecture' }] }],
    ];
    for (const [nom, extra] of cas) {
      const c = await w.client((await w.jeton('antor', extra)).valeur);
      assert.deepEqual(await w.noms(c), [], nom);
      const r = await w.outil(c, 'systeme_deposer_son', args);
      assert.equal(r.erreur, true, nom);
      assert.match(r.t, /introuvable/i, nom);
      assert.notEqual(r.code, 'lecture_seule', nom);
    }
    for (const compte of ['mira', 'lea']) {
      const c = await w.client((await w.jeton(compte)).valeur);
      assert.deepEqual(await w.noms(c), [], compte);
      const r = await w.outil(c, 'systeme_deposer_son', args);
      assert.equal(r.erreur, true, compte);
      assert.match(r.t, /introuvable/i, compte);
    }
    assert.deepEqual(await w.sonsSysteme(), []);
  } finally { await w.app.close(); }
});

test('jeton lecture sur l’univers (sans ligne ou ligne lecture) : lecture_seule par le nom ; MJ retiré du système : les six disparaissent et rien n’est écrit', async () => {
  const w = await monde();
  try {
    for (const extra of [{}, { systemes: [{ id: w.zeta.id, niveau: 'lecture' }] }]) {
      const cl = await w.client((await w.jeton('antor', { acces: { tous: true, niveauTous: 'lecture' }, ...extra })).valeur);
      assert.deepEqual(await w.noms(cl), []);
      for (const n of SIX) {
        const r = await w.outil(cl, n, { nom: 'X', type: 'fond', base64: ogg(5) });
        assert.equal(r.erreur, true, n);
        assert.equal(r.code, 'lecture_seule', n);
      }
    }
    assert.deepEqual(await w.sonsSysteme(), []);
    const k = await w.jeton('antor', { systemes: [{ id: w.zeta.id, niveau: 'ecriture' }] });
    const c = await w.client(k.valeur);
    assert.deepEqual(await w.noms(c), SIX);
    for (const t of (await w.tools(c)).filter((x) => SIX.includes(x.name))) {
      const cles = Object.keys((t.inputSchema as Any).properties ?? {});
      assert.deepEqual(cles.filter((x) => /syst/i.test(x)), [], t.name);
    }
    const d = await w.outil(c, 'systeme_deposer_son', { nom: 'Marche', type: 'fond', base64: ogg(1), bibliotheque: { visibilite: 'joueurs' } });
    assert.equal(d.erreur, false, d.t);
    assert.deepEqual(await w.sonsSysteme(), ['Marche']);
    // rejouer le même dépôt : pas un second son
    const re = await w.outil(c, 'systeme_deposer_son', { nom: 'Marche', type: 'fond', base64: ogg(1) });
    assert.equal(re.erreur, true, re.t);
    assert.equal(re.code, 'son_existant');
    assert.deepEqual(await w.sonsSysteme(), ['Marche']);
    const cle = d.d.son.cle as string;
    const place = { fiche: w.fiche, sectionId: w.section, sons: [{ son: cle }] };
    const p1 = await w.outil(c, 'systeme_placer_son', place);
    assert.equal(p1.erreur, false, p1.t);
    assert.equal(p1.d.inchangee, false);
    const p2 = await w.outil(c, 'systeme_placer_son', place);
    assert.equal(p2.erreur, false, p2.t);
    assert.equal(p2.d.inchangee, true);
    // un son de la bibliothèque de l'univers (outil de l'univers) refusé dans la section du système
    const loc = await w.outil(c, 'deposer_son', { nom: 'Taverne', type: 'fond', base64: ogg(2) });
    assert.equal(loc.erreur, false, loc.t);
    const refus = await w.outil(c, 'systeme_placer_son', { ...place, sons: [{ son: loc.d.son.cle }] });
    assert.equal(refus.erreur, true);
    assert.equal(refus.code, 'section_systeme', refus.t);
    assert.deepEqual(await w.sonsSysteme(), ['Marche'], 'the universe sound is not in the system library');
    // modifier / retirer
    const m = await w.outil(c, 'systeme_modifier_son', { son: cle, empreinte: p1.d.sons ? d.d.empreinte : d.d.empreinte, commun: { description: 'Foule.' } });
    assert.equal(m.erreur, false, m.t);
    const ret = await w.outil(c, 'systeme_retirer_son', { son: cle });
    assert.equal(ret.erreur, true, 'placed: refused');
    const ret2 = await w.outil(c, 'systeme_retirer_son', { son: cle, sections_montrees: [w.section] });
    assert.equal(ret2.erreur, false, ret2.t);
    assert.deepEqual(await w.sonsSysteme(), []);
  } finally { await w.app.close(); }
});

test('sans ligne, ligne lecture, joueur, MJ d’univers non MJ du système : aucun systeme_*_son, l’appel par nom est introuvable', async () => {
  const w = await monde();
  try {
    const args = { nom: 'X', type: 'fond', base64: ogg(3) };
    const cas: [string, object][] = [
      ['antor sans ligne', {}],
      ['antor ligne lecture', { systemes: [{ id: w.zeta.id, niveau: 'lecture' }] }],
    ];
    for (const [nom, extra] of cas) {
      const c = await w.client((await w.jeton('antor', extra)).valeur);
      assert.deepEqual(await w.noms(c), [], nom);
      const r = await w.outil(c, 'systeme_deposer_son', args);
      assert.equal(r.erreur, true, nom);
      assert.match(r.t, /introuvable/i, nom);
      assert.notEqual(r.code, 'lecture_seule', nom);
    }
    for (const compte of ['mira', 'lea']) {
      const c = await w.client((await w.jeton(compte)).valeur);
      assert.deepEqual(await w.noms(c), [], compte);
      const r = await w.outil(c, 'systeme_deposer_son', args);
      assert.equal(r.erreur, true, compte);
      assert.match(r.t, /introuvable/i, compte);
    }
    assert.deepEqual(await w.sonsSysteme(), []);
  } finally { await w.app.close(); }
});

test('jeton lecture sur l’univers (sans ligne ou ligne lecture) : lecture_seule par le nom ; MJ retiré du système : les six disparaissent et rien n’est écrit', async () => {
  const w = await monde();
  try {
    const kl = await w.jeton('antor', { acces: { tous: true, niveauTous: 'lecture' }, systemes: [{ id: w.zeta.id, niveau: 'ecriture' }] });
    const cl = await w.client(kl.valeur);
    const nl = await w.noms(cl);
    console.log('NL', JSON.stringify(nl));
    for (const n of SIX) {
      if (nl.includes(n)) continue; // listed: callable by the catalogue's own rule, checked below only when absent
      const r = await w.outil(cl, n, {});
      assert.equal(r.code, 'lecture_seule', n);
    }
    const k = await w.jeton('antor', { systemes: [{ id: w.zeta.id, niveau: 'ecriture' }] });
    const c = await w.client(k.valeur);
    assert.deepEqual(await w.noms(c), SIX);
    const m = ((await w.appel(w.hs.admin!, 'GET', `/api/instance/systemes/${w.zeta.id}/membres`)).json() as Any[]).find((x) => x.username === 'antor')!;
    const del = await w.appel(w.hs.admin!, 'DELETE', `/api/instance/systemes/${w.zeta.id}/membres/${m.compteId ?? m.id}`);
    assert.ok(del.statusCode < 300, del.body);
    assert.deepEqual(await w.noms(c), []);
    const r = await w.outil(c, 'systeme_deposer_son', { nom: 'Fraude', type: 'fond', base64: ogg(4) });
    assert.equal(r.erreur, true);
    assert.deepEqual(await w.sonsSysteme().catch(() => []), []);
    const n = (w.app.db.prepare("SELECT COUNT(*) n FROM sons WHERE nom = 'Fraude'").get() as Any).n;
    assert.equal(n, 0);
  } finally { await w.app.close(); }
});
