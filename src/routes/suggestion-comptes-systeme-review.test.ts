// Revue de kanevas-suggestion-comptes-systeme-route (B-121, AD-suggestion-comptes-1 à 3) : GET /api/instance/systemes/:sid/comptes?q=
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { buildApp } = await import('../app.js');
const { assurerCompte } = await import('../services/comptes.js');
type App = Awaited<ReturnType<typeof buildApp>>;
type H = { cookie: string };

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({
    method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}`,
  });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c);
  return { cookie: `kanevas_session=${c.value}` };
}

// antor crée le système Zeta (donc MJ), puis l'admin le laisse à mira seule ; lea et teo existent.
async function monde() {
  const app = await buildApp();
  const antor = await connecter(app, 'antor');
  const lea = await connecter(app, 'lea');
  await connecter(app, 'mira');
  await connecter(app, 'teo');
  const admin = await connecter(app, 'admin');
  const lame = (await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom: 'Lame' } })).json();
  const sys = (await app.inject({ method: 'POST', url: `/api/univers/${lame.id}/systeme-nouveau`, headers: antor, payload: { nom: 'Zeta' } })).json();
  const base = `/api/instance/systemes/${sys.id}/membres`;
  const id = (u: string) => (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(u) as { id: number }).id;
  await app.inject({ method: 'POST', url: base, headers: admin, payload: { username: 'mira' } });
  await app.inject({ method: 'DELETE', url: `${base}/${id('antor')}`, headers: admin });
  const sug = (h: H | null, q?: string, sid: number | string = sys.id) =>
    app.inject({ method: 'GET', url: `/api/instance/systemes/${sid}/comptes${q === undefined ? '' : `?q=${encodeURIComponent(q)}`}`, headers: h ?? {} });
  return { app, antor, lea, admin, sys, base, id, sug };
}
const noms = (r: { json(): { comptes: { username: string }[] } }) => r.json().comptes.map((c) => c.username);

test('admin : « le » propose lea, « mi » rien car mira est MJ du système, forme {comptes:[{username}]}', async () => {
  const w = await monde();
  const le = await w.sug(w.admin, 'le');
  assert.equal(le.statusCode, 200);
  assert.deepEqual(le.json(), { comptes: [{ username: 'lea' }] });
  assert.deepEqual((await w.sug(w.admin, 'mi')).json(), { comptes: [] });
  assert.deepEqual((await w.sug(w.admin, 'MI')).json(), { comptes: [] });
  // antor, retiré, redevient proposable ; l'ajout exclut à nouveau
  assert.deepEqual(noms(await w.sug(w.admin, 'an')), ['antor']);
  await w.app.inject({ method: 'POST', url: w.base, headers: w.admin, payload: { username: 'antor' } });
  assert.deepEqual((await w.sug(w.admin, 'an')).json(), { comptes: [] });
  await w.app.close();
});

test('admin : q vide, absent, blanc → []; au plus 8, alphabétique ; % _ \\ littéraux ; q répété sans effet de bord', async () => {
  const w = await monde();
  for (const q of ['', undefined, '   ']) assert.deepEqual((await w.sug(w.admin, q)).json(), { comptes: [] });
  for (const n of ['zed', 'zoe', 'zia', 'zan', 'zul', 'zev', 'zok', 'zip', 'zzz']) assurerCompte(w.app.db, n);
  assert.deepEqual(noms(await w.sug(w.admin, 'z')), ['zan', 'zed', 'zev', 'zia', 'zip', 'zoe', 'zok', 'zul']);
  assurerCompte(w.app.db, 'a_b'); assurerCompte(w.app.db, 'axb');
  assert.deepEqual(noms(await w.sug(w.admin, 'a_')), ['a_b']);
  for (const q of ['%', '\\', '_']) assert.deepEqual((await w.sug(w.admin, q)).json(), { comptes: [] });
  const rep = await w.app.inject({ method: 'GET', url: `/api/instance/systemes/${w.sys.id}/comptes?q=le&q=te`, headers: w.admin });
  assert.ok(rep.statusCode === 200 || rep.statusCode === 400);
  await w.app.close();
});

test('exclusion par système : un MJ d’un autre système reste proposé ici', async () => {
  const w = await monde();
  const lame2 = (await w.app.inject({ method: 'POST', url: '/api/univers', headers: w.antor, payload: { nom: 'Brume' } })).json();
  const s2 = (await w.app.inject({ method: 'POST', url: `/api/univers/${lame2.id}/systeme-nouveau`, headers: w.antor, payload: { nom: 'Eta' } })).json();
  await w.app.inject({ method: 'POST', url: `/api/instance/systemes/${s2.id}/membres`, headers: w.admin, payload: { username: 'lea' } });
  assert.deepEqual(noms(await w.sug(w.admin, 'le')), ['lea']);
  assert.deepEqual((await w.sug(w.admin, 'le', s2.id)).json(), { comptes: [] });
  await w.app.close();
});

test('non-admin (MJ du système, MJ d’univers, joueuse) et id inconnu : même 404 octet pour octet que l’ajout d’un MJ', async () => {
  const w = await monde();
  await w.app.inject({ method: 'POST', url: w.base, headers: w.admin, payload: { username: 'lea' } }); // lea MJ du système
  const lea = w.lea;
  const sansRole = await connecter(w.app, 'teo');
  const cas: [string, H][] = [['MJ du système', lea], ['MJ d’univers non admin', w.antor], ['sans rôle', sansRole]];
  for (const [nom, h] of cas) {
    const s = await w.sug(h, 'te');
    const a = await w.app.inject({ method: 'POST', url: w.base, headers: h, payload: { username: 'teo' } });
    assert.equal(s.statusCode, 404, nom);
    assert.equal(s.body, a.body, nom);
    assert.ok(!s.body.includes('teo'), nom);
  }
  for (const sid of [99999, 'abc']) {
    const s = await w.sug(w.admin, 'te', sid);
    const a = await w.app.inject({ method: 'POST', url: `/api/instance/systemes/${sid}/membres`, headers: w.admin, payload: { username: 'teo' } });
    assert.equal(s.statusCode, a.statusCode, String(sid));
    assert.equal(s.statusCode, 404, String(sid));
    assert.equal(s.body, a.body, String(sid));
  }
  // un id d'univers ordinaire n'est pas un système
  const uid = (w.app.db.prepare('SELECT id FROM univers WHERE espace_systeme_id IS NULL').get() as { id: number }).id;
  assert.equal((await w.sug(w.admin, 'te', uid)).statusCode, 404);
  await w.app.close();
});

test('sans session : aucun compte ; jeton d’import : pas de route', async () => {
  const w = await monde();
  const r = await w.sug(null, 'te');
  assert.ok([401, 404].includes(r.statusCode));
  assert.ok(!r.body.includes('teo'));
  const v1 = await w.app.inject({ method: 'GET', url: `/api/v1/instance/systemes/${w.sys.id}/comptes?q=te` });
  assert.notEqual(v1.statusCode, 200);
  await w.app.close();
});
