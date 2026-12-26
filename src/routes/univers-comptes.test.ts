// Review tests of kanevas-suggestion-comptes-membres-route (B-121, AD-suggestion-comptes-3).
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterInstance } = await import('./monde-routes-instance.js');
const { assurerCompte } = await import('../services/comptes.js');
type App = Awaited<ReturnType<typeof monterInstance>>;

async function connecter(app: App, compte: string) {
  const res = await app.inject({
    method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}`,
  });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c);
  return { cookie: `kanevas_session=${c.value}` };
}

test('GET /api/univers/:id/comptes : MJ, joueur, étranger, inconnu, sans session', async () => {
  const app = await monterInstance();
  const antor = await connecter(app, 'antor');
  const lea = await connecter(app, 'lea');
  const teo = await connecter(app, 'teo');
  const u = (await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom: 'U' } })).json();
  await app.inject({ method: 'POST', url: `/api/univers/${u.id}/membres`, headers: antor, payload: { username: 'lea' } });
  const get = (h: { cookie: string }, id: number | string, q?: string) =>
    app.inject({ method: 'GET', url: `/api/univers/${id}/comptes${q === undefined ? '' : `?q=${encodeURIComponent(q)}`}`, headers: h });

  const te = await get(antor, u.id, 'te');
  assert.equal(te.statusCode, 200);
  assert.deepEqual(te.json().comptes.map((c: { nom: string }) => c.nom), ['teo']); assert.deepEqual(Object.keys(te.json().comptes[0]), ['compteId', 'nom']);
  assert.deepEqual((await get(antor, u.id, 'le')).json(), { comptes: [] });
  assert.deepEqual((await get(antor, u.id, '')).json(), { comptes: [] });
  assert.deepEqual((await get(antor, u.id)).json(), { comptes: [] });
  assert.deepEqual((await get(antor, u.id, '%')).json(), { comptes: [] });
  assert.deepEqual((await get(antor, u.id, '_')).json(), { comptes: [] });
  assert.deepEqual((await get(antor, u.id, '\\')).json(), { comptes: [] });
  // q répété : pas un tableau accepté comme préfixe
  const rep = await app.inject({ method: 'GET', url: `/api/univers/${u.id}/comptes?q=te&q=le`, headers: antor });
  assert.equal(rep.statusCode, 200);

  assert.equal((await get(lea, u.id, 'te')).statusCode, 403);
  assert.equal((await get(teo, u.id, 'te')).statusCode, 404);
  assert.equal((await get(antor, 9999, 'te')).statusCode, 404);
  assert.equal((await get(antor, 'abc', 'te')).statusCode, 404);
  assert.equal((await app.inject({ method: 'GET', url: `/api/univers/${u.id}/comptes?q=te` })).statusCode, 401);

  // hors portée d'import : le cookie n'y ouvre rien
  for (const p of ['/api/v1', '/api/import/v1']) {
    const r = await app.inject({ method: 'GET', url: `${p}/univers/${u.id}/comptes?q=te`, headers: antor });
    assert.ok(r.statusCode === 401 || r.statusCode === 404, `${p} ${r.statusCode}`);
  }
  await app.close();
});

test('cap de 8 par la route', async () => {
  const app = await monterInstance();
  const antor = await connecter(app, 'antor');
  for (let i = 0; i < 10; i++) assurerCompte(app.db, `pj${String.fromCharCode(97 + i)}`);
  const u = (await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom: 'U' } })).json();
  const r = await app.inject({ method: 'GET', url: `/api/univers/${u.id}/comptes?q=PJ`, headers: antor });
  assert.deepEqual(r.json().comptes.map((c: { nom: string }) => c.nom),
    ['pja', 'pjb', 'pjc', 'pjd', 'pje', 'pjf', 'pjg', 'pjh']);
  await app.close();
});
