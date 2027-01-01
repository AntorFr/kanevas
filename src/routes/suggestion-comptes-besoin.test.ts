// Tests d'ensemble de kanevas-suggestion-comptes-membres, écrits depuis le besoin (B-121, P-30 étapes 1 et 4, E-4).
// Porte de l'effet : GET /api/univers/:id/comptes?q= , base, droits et routes réels, connexion au bouchon.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApi } = await import('./monde-routes-api.js');
const { assurerCompte } = await import('../services/comptes.js');
type App = Awaited<ReturnType<typeof monterApi>>;
type H = { cookie: string };

async function connecter(app: App, compte: string): Promise<H> {
  const res = await app.inject({
    method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}`,
  });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c, `connexion de ${compte}`);
  return { cookie: `kanevas_session=${c.value}` };
}

const suggere = (app: App, h: H, id: number | string, q?: string) =>
  app.inject({ method: 'GET', url: `/api/univers/${id}/comptes${q === undefined ? '' : `?q=${encodeURIComponent(q)}`}`, headers: h });
const noms = (r: { json(): { comptes: { compteId: number; nom: string }[] } }) => r.json().comptes.map((c) => c.nom);

async function lame(app: App) {
  const antor = await connecter(app, 'antor');
  const lea = await connecter(app, 'lea');
  const teo = await connecter(app, 'teo');
  await connecter(app, 'mira');
  const u = (await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom: 'Lame d’Ébène' } })).json();
  await app.inject({ method: 'POST', url: `/api/univers/${u.id}/membres`, headers: antor, payload: { username: 'lea' } });
  return { antor, lea, teo, id: u.id as number };
}

test('B-121 nominal : « te » propose teo ; « le » ne propose rien car lea est déjà membre', async () => {
  const app = await monterApi();
  const { antor, id } = await lame(app);
  const te = await suggere(app, antor, id, 'te');
  assert.equal(te.statusCode, 200);
  assert.deepEqual(noms(te), ['teo']); assert.deepEqual(Object.keys(te.json().comptes[0]), ['compteId', 'nom']);
  assert.deepEqual((await suggere(app, antor, id, 'le')).json(), { comptes: [] });
  await app.close();
});

test('B-121 bords : sans casse, alphabétique, sans les membres, 8 au plus', async () => {
  const app = await monterApi();
  const { antor, id } = await lame(app);
  assert.deepEqual(noms(await suggere(app, antor, id, 'TE')), ['teo']);
  for (const n of ['zed', 'zoe', 'zia', 'zan', 'zul', 'zev', 'zok', 'zip']) assurerCompte(app.db, n);
  const huit = await suggere(app, antor, id, 'z');
  assert.deepEqual(noms(huit), ['zan', 'zed', 'zev', 'zia', 'zip', 'zoe', 'zok', 'zul']);
  assurerCompte(app.db, 'zzz'); // un neuvième : jamais rendu
  const encore = await suggere(app, antor, id, 'Z');
  assert.equal(encore.json().comptes.length, 8);
  assert.deepEqual(noms(encore), ['zan', 'zed', 'zev', 'zia', 'zip', 'zoe', 'zok', 'zul']);
  // le préfixe seul compte : « eo » n'est pas un début de « teo »
  assert.deepEqual((await suggere(app, antor, id, 'eo')).json(), { comptes: [] });
  // un membre ajouté disparaît de la liste
  await app.inject({ method: 'POST', url: `/api/univers/${id}/membres`, headers: antor, payload: { username: 'teo' } });
  assert.deepEqual((await suggere(app, antor, id, 'te')).json(), { comptes: [] });
  await app.close();
});

test('B-121 bords : q vide, absent ou blanc donne []', async () => {
  const app = await monterApi();
  const { antor, id } = await lame(app);
  for (const q of ['', undefined, '   ']) {
    const r = await suggere(app, antor, id, q);
    assert.equal(r.statusCode, 200);
    assert.deepEqual(r.json(), { comptes: [] });
  }
  await app.close();
});

test('B-121 bords : %, _ et \\ sont traités littéralement', async () => {
  const app = await monterApi();
  const { antor, id } = await lame(app);
  for (const n of ['a_b', 'axb', 'a%c', 'abc', 'e\\f', 'eff']) {
    try { assurerCompte(app.db, n); } catch { /* identifiant refusé : le cas correspondant ne rend rien de plus */ }
  }
  assert.deepEqual(noms(await suggere(app, antor, id, 'a_')), ['a_b']);
  assert.deepEqual(noms(await suggere(app, antor, id, 'a%')), ['a%c']);
  assert.deepEqual(noms(await suggere(app, antor, id, 'e\\')), ['e\\f']);
  assert.deepEqual((await suggere(app, antor, id, '%')).json(), { comptes: [] });
  assert.deepEqual((await suggere(app, antor, id, '_')).json(), { comptes: [] });
  assert.deepEqual((await suggere(app, antor, id, '\\')).json(), { comptes: [] });
  await app.close();
});

test('B-121 exclusions : ne rend que des identifiants, jamais autre chose', async () => {
  const app = await monterApi();
  const { antor, id } = await lame(app);
  const r = await suggere(app, antor, id, 't');
  assert.deepEqual(Object.keys(r.json()), ['comptes']);
  for (const c of r.json().comptes) assert.deepEqual(Object.keys(c), ['compteId', 'nom']);
  await app.close();
});

test('B-121 échec : joueur, MJ d’un autre univers, id inconnu reçoivent la réponse de l’ajout', async () => {
  const app = await monterApi();
  const { lea, teo, id } = await lame(app);
  const ajout = (h: H, cible: number | string) =>
    app.inject({ method: 'POST', url: `/api/univers/${cible}/membres`, headers: h, payload: { username: 'mira' } });
  // MJ d'un autre univers : teo crée le sien
  const autre = (await app.inject({ method: 'POST', url: '/api/univers', headers: teo, payload: { nom: 'Autre' } })).json();
  for (const [h, cible] of [[lea, id], [teo, id], [teo, 99999]] as [H, number][]) {
    const refus = await ajout(h, cible);
    const sugg = await suggere(app, h, cible, 'mi');
    assert.equal(sugg.statusCode, refus.statusCode, `même statut que l'ajout, cible ${cible}`);
    assert.deepEqual(sugg.json(), refus.json(), `même corps que l'ajout, cible ${cible}`);
    assert.ok(!JSON.stringify(sugg.json()).includes('mira'));
  }
  assert.equal(typeof autre.id, 'number');
  await app.close();
});

test('B-121 échec : MJ d’un autre univers et id inconnu reçoivent 404', async () => {
  const app = await monterApi();
  const { antor, teo, id } = await lame(app);
  assert.equal((await suggere(app, antor, id, 'mi')).statusCode, 200);
  await app.inject({ method: 'POST', url: '/api/univers', headers: teo, payload: { nom: 'Autre' } });
  assert.equal((await suggere(app, teo, id, 'mi')).statusCode, 404);
  assert.equal((await suggere(app, teo, 99999, 'mi')).statusCode, 404);
  await app.close();
});

test('B-121 échec : sans session, 401 et aucun identifiant', async () => {
  const app = await monterApi();
  const { id } = await lame(app);
  const r = await app.inject({ method: 'GET', url: `/api/univers/${id}/comptes?q=te` });
  assert.equal(r.statusCode, 401);
  assert.ok(!r.body.includes('teo'));
  await app.close();
});

test('B-156 échec (critère amendé) : joueur de l’univers 403, MJ d’un autre univers et id inconnu 404, sans identifiant rendu', async () => {
  const app = await monterApi();
  const { lea, teo, id } = await lame(app);
  await app.inject({ method: 'POST', url: '/api/univers', headers: teo, payload: { nom: 'Autre' } });
  for (const [h, cible, statut] of [[lea, id, 403], [teo, id, 404], [teo, 99999, 404]] as [H, number, number][]) {
    const r = await suggere(app, h, cible, 'mi');
    assert.equal(r.statusCode, statut, `cible ${cible}`);
    assert.ok(!r.body.includes('mira'), `aucun identifiant rendu, cible ${cible}`);
  }
  await app.close();
});
