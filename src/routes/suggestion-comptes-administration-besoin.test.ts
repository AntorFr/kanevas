// Tests d'ensemble de kanevas-suggestion-comptes-administration, écrits depuis le besoin (B-121 / B-156, P-42 étapes 2 et 4, E-5).
// Porte de l'effet : GET /api/instance/univers/:id/comptes?q= , base, droits et routes réels, connexion au bouchon.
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

const suggere = (app: App, h: H | null, id: number | string, q?: string) =>
  app.inject({ method: 'GET', url: `/api/instance/univers/${id}/comptes${q === undefined ? '' : `?q=${encodeURIComponent(q)}`}`, headers: h ?? {} });
const noms = (r: { json(): { comptes: { compteId: number; nom: string }[] } }) => r.json().comptes.map((c) => c.nom);

// Lame d'Ébène : antor (MJ) et lea (joueuse) ; teo et mira existent, sans univers ; admin n'a aucun rôle.
async function monde() {
  const app = await monterApi();
  const antor = await connecter(app, 'antor');
  const lea = await connecter(app, 'lea');
  await connecter(app, 'teo');
  await connecter(app, 'mira');
  const admin = await connecter(app, 'admin');
  const u = (await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom: 'Lame d’Ébène' } })).json();
  await app.inject({ method: 'POST', url: `/api/univers/${u.id}/membres`, headers: antor, payload: { username: 'lea' } });
  return { app, antor, lea, admin, id: u.id as number };
}

test('B-121 admin nominal : « te » propose teo, « le » ne propose rien car lea est déjà membre', async () => {
  const { app, admin, id } = await monde();
  const te = await suggere(app, admin, id, 'te');
  assert.equal(te.statusCode, 200);
  assert.deepEqual(noms(te), ['teo']); assert.deepEqual(Object.keys(te.json().comptes[0]), ['compteId', 'nom']);
  assert.deepEqual((await suggere(app, admin, id, 'le')).json(), { comptes: [] });
  await app.close();
});

test('B-121 admin bords : sans casse, alphabétique, 8 au plus, préfixe seulement, membre ajouté retiré de la liste', async () => {
  const { app, admin, antor, id } = await monde();
  assert.deepEqual(noms(await suggere(app, admin, id, 'TE')), ['teo']);
  assert.deepEqual(noms(await suggere(app, admin, id, 'mi')), ['mira']);
  assert.deepEqual((await suggere(app, admin, id, 'eo')).json(), { comptes: [] });
  for (const n of ['zed', 'zoe', 'zia', 'zan', 'zul', 'zev', 'zok', 'zip']) assurerCompte(app.db, n);
  assert.deepEqual(noms(await suggere(app, admin, id, 'z')), ['zan', 'zed', 'zev', 'zia', 'zip', 'zoe', 'zok', 'zul']);
  assurerCompte(app.db, 'zzz');
  const neuf = await suggere(app, admin, id, 'Z');
  assert.equal(neuf.json().comptes.length, 8);
  assert.deepEqual(noms(neuf), ['zan', 'zed', 'zev', 'zia', 'zip', 'zoe', 'zok', 'zul']);
  await app.inject({ method: 'POST', url: `/api/univers/${id}/membres`, headers: antor, payload: { username: 'teo' } });
  assert.deepEqual((await suggere(app, admin, id, 'te')).json(), { comptes: [] });
  await app.close();
});

test('B-121 admin bords : q vide, absent ou blanc donne []', async () => {
  const { app, admin, id } = await monde();
  for (const q of ['', undefined, '   ']) {
    const r = await suggere(app, admin, id, q);
    assert.equal(r.statusCode, 200);
    assert.deepEqual(r.json(), { comptes: [] });
  }
  await app.close();
});

test('B-121 admin bords : %, _ et \\ sont des caractères littéraux, pas des jokers', async () => {
  const { app, admin, id } = await monde();
  assurerCompte(app.db, 'a_b');
  assurerCompte(app.db, 'axb');
  assurerCompte(app.db, 'pct%x');
  assurerCompte(app.db, 'pctzz');
  assert.deepEqual(noms(await suggere(app, admin, id, 'a_')), ['a_b']);
  assert.deepEqual(noms(await suggere(app, admin, id, 'pct%')), ['pct%x']);
  assert.deepEqual((await suggere(app, admin, id, '%')).json(), { comptes: [] });
  assert.deepEqual((await suggere(app, admin, id, '\\')).json(), { comptes: [] });
  await app.close();
});

test('B-121 admin exclusions : seuls les membres de l’univers visé sont retirés, pas ceux des autres univers', async () => {
  const { app, admin, antor, id } = await monde();
  const autre = (await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom: 'Brume' } })).json();
  await app.inject({ method: 'POST', url: `/api/univers/${autre.id}/membres`, headers: antor, payload: { username: 'teo' } });
  // teo est membre de Brume, pas de Lame d'Ébène : proposé pour Lame, exclu pour Brume
  assert.deepEqual(noms(await suggere(app, admin, id, 'te')), ['teo']);
  assert.deepEqual((await suggere(app, admin, autre.id, 'te')).json(), { comptes: [] });
  // lea est membre de Lame, pas de Brume
  assert.deepEqual(noms(await suggere(app, admin, autre.id, 'le')), ['lea']);
  await app.close();
});

test('B-121 admin exclusions : la réponse ne porte que des identifiants, ni compte ni date', async () => {
  const { app, admin, id } = await monde();
  const r = await suggere(app, admin, id, 't');
  assert.deepEqual(Object.keys(r.json()), ['comptes']);
  assert.deepEqual(noms(r), ['teo']); assert.deepEqual(Object.keys(r.json().comptes[0]), ['compteId', 'nom']);
  await app.close();
});

test('B-121 échec : un non-admin reçoit 404, octet pour octet comme l’ajout d’un membre d’instance', async () => {
  const { app, antor, lea, id } = await monde();
  for (const [nom, h] of [['MJ de l’univers', antor], ['joueuse de l’univers', lea]] as const) {
    const sug = await suggere(app, h, id, 'te');
    const ajout = await app.inject({ method: 'POST', url: `/api/instance/univers/${id}/membres`, headers: h, payload: { username: 'teo' } });
    assert.equal(sug.statusCode, 404, nom);
    assert.equal(ajout.statusCode, 404, nom);
    assert.equal(sug.body, ajout.body, nom);
    assert.ok(!sug.body.includes('teo'), `${nom} : aucun compte dans le refus`);
  }
  await app.close();
});

test('B-121 échec : sans session, la route refuse comme l’ajout d’un membre d’instance et ne rend aucun compte', async () => {
  const { app, id } = await monde();
  const sug = await suggere(app, null, id, 'te');
  const ajout = await app.inject({ method: 'POST', url: `/api/instance/univers/${id}/membres`, payload: { username: 'teo' } });
  assert.equal(sug.statusCode, ajout.statusCode);
  assert.ok(sug.statusCode === 401 || sug.statusCode === 404, `statut ${sug.statusCode}`);
  assert.ok(!sug.body.includes('teo'));
  await app.close();
});

test('B-121 échec : univers inconnu ou identifiant non numérique, l’admin reçoit 404 sans liste', async () => {
  const { app, admin } = await monde();
  for (const id of [99999, 'abc']) {
    const r = await suggere(app, admin, id, 'te');
    assert.equal(r.statusCode, 404, String(id));
    assert.ok(!r.body.includes('teo'), String(id));
  }
  await app.close();
});

test('P-42 étape 4 : un identifiant sans compte n’est pas proposé et « Ajouter » le refuse sans rien créer', async () => {
  const { app, admin, id } = await monde();
  assert.deepEqual((await suggere(app, admin, id, 'nad')).json(), { comptes: [] });
  const avant = (app.db.prepare('SELECT COUNT(*) AS n FROM comptes').get() as { n: number }).n;
  const ajout = await app.inject({ method: 'POST', url: `/api/instance/univers/${id}/membres`, headers: admin, payload: { username: 'nadia' } });
  assert.ok(ajout.statusCode >= 400 && ajout.statusCode < 500, `statut ${ajout.statusCode}`);
  assert.equal((app.db.prepare('SELECT COUNT(*) AS n FROM comptes').get() as { n: number }).n, avant);
  assert.deepEqual((await suggere(app, admin, id, 'nad')).json(), { comptes: [] });
  await app.close();
});

test('P-42 étape 2 : choisir teo dans la suggestion puis « Ajouter » fait de Téo un membre de l’univers', async () => {
  const { app, admin, id } = await monde();
  assert.deepEqual(noms(await suggere(app, admin, id, 'te')), ['teo']);
  const ajout = await app.inject({ method: 'POST', url: `/api/instance/univers/${id}/membres`, headers: admin, payload: { username: 'teo', role: 'joueur' } });
  assert.equal(ajout.statusCode, 201, ajout.body);
  const membres = (await app.inject({ method: 'GET', url: `/api/instance/univers/${id}/membres`, headers: admin })).json() as { username: string }[];
  assert.ok(membres.some((m) => m.username === 'teo'));
  assert.deepEqual((await suggere(app, admin, id, 'te')).json(), { comptes: [] });
  await app.close();
});
