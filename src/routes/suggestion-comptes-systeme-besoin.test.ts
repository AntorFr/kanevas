// Tests d'ensemble de kanevas-suggestion-comptes-systeme, écrits depuis le besoin (B-156 / B-121, P-42 étapes 3 à 5, E-15).
// Porte de l'effet : GET /api/instance/systemes/:sid/comptes?q= , base, droits et routes réels, connexion au bouchon.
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

const suggere = (app: App, h: H | null, sid: number | string, q?: string) =>
  app.inject({ method: 'GET', url: `/api/instance/systemes/${sid}/comptes${q === undefined ? '' : `?q=${encodeURIComponent(q)}`}`, headers: h ?? {} });
const noms = (r: { json(): { comptes: { compteId: number; nom: string }[] } }) => r.json().comptes.map((c) => c.nom);
const designer = (app: App, h: H, sid: number, username: string) =>
  app.inject({ method: 'POST', url: `/api/instance/systemes/${sid}/membres`, headers: h, payload: { username } });

// Deux systèmes, Zeta et Omega, créés par antor ; on vide leurs MJ, puis mira est le seul MJ de Zeta.
// lea, teo existent sans rôle sur Zeta ; admin est l'admin d'instance.
async function monde() {
  const app = await monterApi();
  const antor = await connecter(app, 'antor');
  const lea = await connecter(app, 'lea');
  const mira = await connecter(app, 'mira');
  await connecter(app, 'teo');
  const admin = await connecter(app, 'admin');
  const u = (await app.inject({ method: 'POST', url: '/api/univers', headers: antor, payload: { nom: 'Lame' } })).json();
  const zeta = (await app.inject({ method: 'POST', url: `/api/univers/${u.id}/systeme-nouveau`, headers: antor, payload: { nom: 'Zeta' } })).json();
  const omega = (await app.inject({ method: 'POST', url: `/api/univers/${u.id}/systeme-nouveau`, headers: antor, payload: { nom: 'Omega' } })).json();
  for (const s of [zeta, omega]) {
    const mjs = (await app.inject({ method: 'GET', url: `/api/instance/systemes/${s.id}/membres`, headers: admin })).json() as { compteId: number }[];
    for (const m of mjs) await app.inject({ method: 'DELETE', url: `/api/instance/systemes/${s.id}/membres/${m.compteId}`, headers: admin });
  }
  assert.equal((await designer(app, admin, zeta.id, 'mira')).statusCode, 201);
  return { app, antor, lea, mira, admin, sid: zeta.id as number, oid: omega.id as number };
}

test('B-156 admin nominal : « le » propose lea, « mi » ne propose rien car mira est déjà MJ du système', async () => {
  const { app, admin, sid } = await monde();
  const le = await suggere(app, admin, sid, 'le');
  assert.equal(le.statusCode, 200);
  assert.deepEqual(noms(le), ['lea']); assert.deepEqual(Object.keys(le.json().comptes[0]), ['compteId', 'nom']);
  assert.deepEqual((await suggere(app, admin, sid, 'mi')).json(), { comptes: [] });
  await app.close();
});

test('B-156 bords : sans casse, préfixe seulement, alphabétique, 8 au plus, MJ désigné retiré de la liste, MJ retiré de nouveau proposé', async () => {
  const { app, admin, sid } = await monde();
  assert.deepEqual(noms(await suggere(app, admin, sid, 'LE')), ['lea']);
  assert.deepEqual((await suggere(app, admin, sid, 'ea')).json(), { comptes: [] });
  for (const n of ['zed', 'zoe', 'zia', 'zan', 'zul', 'zev', 'zok', 'zip']) assurerCompte(app.db, n);
  assert.deepEqual(noms(await suggere(app, admin, sid, 'z')), ['zan', 'zed', 'zev', 'zia', 'zip', 'zoe', 'zok', 'zul']);
  assurerCompte(app.db, 'zzz');
  const neuf = await suggere(app, admin, sid, 'Z');
  assert.equal(neuf.json().comptes.length, 8);
  assert.deepEqual(noms(neuf), ['zan', 'zed', 'zev', 'zia', 'zip', 'zoe', 'zok', 'zul']);
  assert.equal((await designer(app, admin, sid, 'lea')).statusCode, 201);
  assert.deepEqual((await suggere(app, admin, sid, 'le')).json(), { comptes: [] });
  const compteId = (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get('mira') as { id: number }).id;
  assert.equal((await app.inject({ method: 'DELETE', url: `/api/instance/systemes/${sid}/membres/${compteId}`, headers: admin })).statusCode, 204);
  assert.deepEqual(noms(await suggere(app, admin, sid, 'mi')), ['mira']);
  await app.close();
});

test('B-156 bords : q vide, absent ou blanc donne []', async () => {
  const { app, admin, sid } = await monde();
  for (const q of ['', undefined, '   ']) {
    const r = await suggere(app, admin, sid, q);
    assert.equal(r.statusCode, 200);
    assert.deepEqual(r.json(), { comptes: [] });
  }
  await app.close();
});

test('B-156 bords : %, _ et \\ sont des caractères littéraux, pas des jokers', async () => {
  const { app, admin, sid } = await monde();
  assurerCompte(app.db, 'a_b');
  assurerCompte(app.db, 'axb');
  assurerCompte(app.db, 'pct%x');
  assurerCompte(app.db, 'pctzz');
  assert.deepEqual(noms(await suggere(app, admin, sid, 'a_')), ['a_b']);
  assert.deepEqual(noms(await suggere(app, admin, sid, 'pct%')), ['pct%x']);
  assert.deepEqual((await suggere(app, admin, sid, '%')).json(), { comptes: [] });
  assert.deepEqual((await suggere(app, admin, sid, '\\')).json(), { comptes: [] });
  await app.close();
});

test('B-156 exclusions : seuls les MJ du système visé sont retirés ; MJ d’un autre système et membre d’un univers rattaché restent proposés', async () => {
  const { app, admin, sid, oid } = await monde();
  assert.equal((await designer(app, admin, oid, 'teo')).statusCode, 201);
  // teo est MJ d'Omega, pas de Zeta : proposé pour Zeta ; pas pour Omega
  assert.deepEqual(noms(await suggere(app, admin, sid, 'te')), ['teo']);
  assert.deepEqual((await suggere(app, admin, oid, 'te')).json(), { comptes: [] });
  // mira est MJ de Zeta seulement : proposée pour Omega
  assert.deepEqual(noms(await suggere(app, admin, oid, 'mi')), ['mira']);
  // antor a créé l'univers rattaché (membre de l'univers) ; lea y est membre : ni l'un ni l'autre n'est MJ de Zeta, donc proposés
  assert.deepEqual(noms(await suggere(app, admin, sid, 'an')), ['antor']);
  await app.close();
});

test('B-156 exclusions : la réponse ne porte que {compteId, nom}, ni mail ni date', async () => {
  const { app, admin, sid } = await monde();
  const r = await suggere(app, admin, sid, 'le');
  assert.deepEqual(Object.keys(r.json()), ['comptes']);
  assert.deepEqual(Object.keys(r.json().comptes[0]), ['compteId', 'nom']);
  await app.close();
});

test('B-156 échec : un non-admin reçoit le même 404 que pour l’ajout d’un MJ de système, qu’il soit MJ du système, membre d’un univers rattaché ou étranger', async () => {
  const { app, admin, antor, lea, mira, sid } = await monde();
  const refus = await designer(app, antor, sid, 'lea');
  assert.equal(refus.statusCode, 404);
  for (const [qui, h] of [['mira (MJ du système)', mira], ['antor (membre d’un univers rattaché)', antor], ['lea', lea]] as const) {
    const r = await suggere(app, h, sid, 'le');
    assert.equal(r.statusCode, 404, qui);
    assert.equal(r.body, refus.body, qui);
    assert.ok(!r.body.includes('lea'), qui);
  }
  // l'admin, lui, reçoit bien la liste
  assert.equal((await suggere(app, admin, sid, 'le')).statusCode, 200);
  await app.close();
});

test('B-156 échec : un système inconnu donne à l’admin le même 404 que l’ajout d’un MJ ; sans session, aucune liste', async () => {
  const { app, admin, sid } = await monde();
  const ajout = await designer(app, admin, 987654, 'lea');
  assert.equal(ajout.statusCode, 404);
  const r = await suggere(app, admin, 987654, 'le');
  assert.equal(r.statusCode, 404);
  assert.equal(r.body, ajout.body);
  const anonyme = await suggere(app, null, sid, 'le');
  assert.notEqual(anonyme.statusCode, 200);
  assert.ok(!anonyme.body.includes('lea'));
  await app.close();
});

test('B-156 la suggestion ne crée aucun compte et ne désigne personne : un identifiant inconnu est refusé à l’ajout comme avant', async () => {
  const { app, admin, sid } = await monde();
  const avant = (app.db.prepare('SELECT COUNT(*) AS n FROM comptes').get() as { n: number }).n;
  assert.deepEqual((await suggere(app, admin, sid, 'inconnu42')).json(), { comptes: [] });
  const r = await designer(app, admin, sid, 'inconnu42');
  assert.ok(r.statusCode >= 400 && r.statusCode < 500, String(r.statusCode));
  assert.ok(r.body.includes('Aucun compte ne porte cet identifiant.'), r.body);
  assert.equal((app.db.prepare('SELECT COUNT(*) AS n FROM comptes').get() as { n: number }).n, avant);
  const mjs = (await app.inject({ method: 'GET', url: `/api/instance/systemes/${sid}/membres`, headers: admin })).json() as { username: string }[];
  assert.deepEqual(mjs.map((m) => m.username), ['mira']);
  await app.close();
});
