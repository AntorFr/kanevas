// Review tests of kanevas-navigation-univers-annexe-panneau: the read E-43 asks (GET /api/univers/:u/fiches/:fid, plus
// `?mode=joueur` for a GM in Player mode) gives the same body as E-9's read, and no GM block to a player or a GM in Player mode.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { buildApp } = await import('../app.js');
const { semerBouchon } = await import('../bouchon/depart.js');
const { ajouterSection, changerAudience } = await import('../services/sections.js');
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

async function monde() {
  const app = await buildApp();
  semerBouchon(app.db);
  const u = (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get("Lame d'Ébène") as { id: number }).id;
  const antor = (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get('antor') as { id: number }).id;
  const cookies = new Map<string, string>();
  const get = async (compte: string, url: string) => {
    if (!cookies.has(compte)) {
      const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
      cookies.set(compte, `kanevas_session=${res.cookies.find((c) => c.name === 'kanevas_session')!.value}`);
    }
    const r = await app.inject({ method: 'GET', url, headers: { cookie: cookies.get(compte)! } });
    let json: Any;
    try { json = JSON.parse(r.body); } catch { json = r.body; }
    return { status: r.statusCode, json, texte: r.body };
  };
  const creer = await app.inject({
    method: 'POST', url: `/api/univers/${u}/fiches`,
    headers: { cookie: (await (async () => { await get('antor', '/api/univers'); return cookies.get('antor')!; })()), 'content-type': 'application/json' },
    payload: { type: 'lieu', titre: 'Annexe test' },
  });
  const fid = JSON.parse(creer.body).id as number;
  const ouverte = ajouterSection(app.db, antor, u, fid, { titre: 'Ouverte', contenu: 'Texte public VISIBLE\n\n:::mj\nSECRET-DU-MJ\n:::\n' });
  changerAudience(app.db, antor, u, fid, ouverte.id, { joueursLisent: true });
  const fermee = ajouterSection(app.db, antor, u, fid, { titre: 'Fermee', contenu: 'FERME-MJ-SEUL' });
  changerAudience(app.db, antor, u, fid, fermee.id, { joueursLisent: false });
  const toutFerme = await app.inject({
    method: 'POST', url: `/api/univers/${u}/fiches`,
    headers: { cookie: cookies.get('antor')!, 'content-type': 'application/json' },
    payload: { type: 'lieu', titre: 'Tout ferme' },
  });
  const fid2 = JSON.parse(toutFerme.body).id as number;
  const s2 = ajouterSection(app.db, antor, u, fid2, { titre: 'Z', contenu: 'x' });
  changerAudience(app.db, antor, u, fid2, s2.id, { joueursLisent: false });
  return { get, u, fid, fid2 };
}

test('E-43 : le MJ lit la fiche avec ses blocs MJ et sa section fermée', async () => {
  // Panne : le panneau lirait une route qui retire les blocs MJ au MJ.
  const w = await monde();
  const r = await w.get('antor', `/api/univers/${w.u}/fiches/${w.fid}`);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.sections.map((s: Any) => s.titre), ['Ouverte', 'Fermee']);
  assert.match(r.texte, /SECRET-DU-MJ/);
});

test('E-43 : le MJ en Mode Joueur et la joueuse ne reçoivent aucun bloc MJ ni section fermée, même corps', async () => {
  // Panne : `?mode=joueur` ignoré, ou html du MJ servi à la joueuse.
  const w = await monde();
  const mj = await w.get('antor', `/api/univers/${w.u}/fiches/${w.fid}?mode=joueur`);
  const lea = await w.get('lea', `/api/univers/${w.u}/fiches/${w.fid}`);
  for (const r of [mj, lea]) {
    assert.equal(r.status, 200);
    assert.deepEqual(r.json.sections.map((s: Any) => s.titre), ['Ouverte']);
    assert.match(r.texte, /Texte public VISIBLE/);
    assert.doesNotMatch(r.texte, /SECRET-DU-MJ|FERME-MJ-SEUL/);
  }
  assert.deepEqual(mj.json.sections.map((s: Any) => s.html), lea.json.sections.map((s: Any) => s.html));
  assert.equal(mj.json.titre, lea.json.titre);
});

test('E-43 : fiche sans section lisible — 404 en Mode Joueur et pour la joueuse, 200 pour le MJ (relecture)', async () => {
  // Panne : le panneau ne pourrait plus distinguer « aucune section visible » de « introuvable ».
  const w = await monde();
  assert.equal((await w.get('antor', `/api/univers/${w.u}/fiches/${w.fid2}?mode=joueur`)).status, 404);
  assert.equal((await w.get('lea', `/api/univers/${w.u}/fiches/${w.fid2}`)).status, 404);
  assert.equal((await w.get('antor', `/api/univers/${w.u}/fiches/${w.fid2}`)).status, 200);
  assert.equal((await w.get('antor', `/api/univers/${w.u}/fiches/999999`)).status, 404);
});
