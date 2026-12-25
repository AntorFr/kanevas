import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterApp } = await import('./app-socle.js');
const { registerFichesRoutes } = await import('./routes/fiches.js');
const { registerBouchonRoutes } = await import('./routes/bouchon.js');
const { registerCartesRoutes } = await import('./routes/cartes.js');
const { trouverCompte } = await import('./services/comptes.js');
const { creerUnivers } = await import('./services/univers.js');
const { creerJeton } = await import('./services/jetons.js');

type App = Awaited<ReturnType<typeof monterApp>>;

async function connecter(app: App, compte: string) {
  const res = await app.inject({
    method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}`,
  });
  const c = res.cookies.find((x) => x.name === 'kanevas_session');
  assert.ok(c);
  return { cookie: `kanevas_session=${c.value}` };
}

test('monterApp({ gardees: [fiches] }) : 200 avec une session, 401 sans, 404 sur la route non montée', async () => {
  const app = await monterApp({ ouvertes: [registerBouchonRoutes], gardees: [registerFichesRoutes] });
  const antor = await connecter(app, 'antor');
  const u = creerUnivers(app.db, trouverCompte(app.db, 'antor')!.id, { nom: 'Seul' });
  const url = `/api/univers/${u.id}/fiches`;
  const avec = await app.inject({ method: 'GET', url, headers: antor });
  assert.equal(avec.statusCode, 200);
  const sans = await app.inject({ method: 'GET', url });
  assert.equal(sans.statusCode, 401);
  // Cartes n'est pas monté : 404, même avec session, alors que buildApp le sert.
  const carte = await app.inject({ method: 'GET', url: `/api/univers/${u.id}/cartes`, headers: antor });
  assert.equal(carte.statusCode, 404);
  // …et la même route répond quand son enregistreur est donné (le 404 vient bien de l'absence).
  const complet = await monterApp({ ouvertes: [registerBouchonRoutes], gardees: [registerFichesRoutes, registerCartesRoutes] });
  const h = await connecter(complet, 'antor');
  const u2 = creerUnivers(complet.db, trouverCompte(complet.db, 'antor')!.id, { nom: 'Deux' });
  assert.equal((await complet.inject({ method: 'GET', url: `/api/univers/${u2.id}/cartes`, headers: h })).statusCode, 200);
  await app.close();
  await complet.close();
});

test('monterApp sans parts : la santé répond, rien d\'autre n\'existe', async () => {
  const app = await monterApp();
  assert.equal((await app.inject({ method: 'GET', url: '/healthz' })).statusCode, 200);
  assert.equal((await app.inject({ method: 'GET', url: '/api/univers' })).statusCode, 404);
  assert.equal(typeof app.horloge(), 'object');
  assert.ok(app.db && app.assistantDeps && app.connexionClaude && app.connexionCodex);
  assert.equal(typeof app.configAssistant, 'function');
  await app.close();
});

test('/api/v1 avec un seul enregistreur : 401 jeton_invalide sans jeton ou avec un jeton inconnu, 404 hors enregistreur avec un jeton', async () => {
  let appele = 0;
  const app = await monterApp({
    api: [(scope) => { appele++; scope.get('/api/v1/seul', { config: { portee: 'lot' } }, async () => ({ ok: true })); }],
  });
  assert.equal(appele, 1);
  const attendu = { message: 'Jeton invalide.', code: 'jeton_invalide' };
  const sans = await app.inject({ method: 'GET', url: '/api/v1/seul' });
  assert.equal(sans.statusCode, 401);
  assert.deepEqual(sans.json(), attendu);
  const faux = await app.inject({ method: 'GET', url: '/api/v1/seul', headers: { authorization: 'Bearer kvs_nope' } });
  assert.equal(faux.statusCode, 401);
  assert.deepEqual(faux.json(), attendu);
  // Une route d'import qu'aucun enregistreur n'a montée n'existe pas.
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/univers/1/fiches' })).statusCode, 404);
  await app.close();
});

test('/api/v1 : jeton valide → la route de l\'enregistreur répond, un chemin non monté est 404, horloge déplaçable', async () => {
  const app = await monterApp({
    ouvertes: [registerBouchonRoutes],
    api: [(scope) => { scope.get('/api/v1/seul', { config: { portee: 'lot' } }, async () => ({ ok: true })); }],
  });
  await connecter(app, 'antor');
  const id = trouverCompte(app.db, 'antor')!.id;
  const { valeur } = creerJeton(app.db, id, { nom: 'T', dureeJours: 30, acces: { tous: true, niveauTous: 'ecriture' } } as never, app.horloge());
  const h = { authorization: `Bearer ${valeur}` };
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/seul', headers: h })).statusCode, 200);
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/ailleurs', headers: h })).statusCode, 404);
  // L'horloge décorée est celle de la garde : un jour après l'expiration, le jeton est refusé.
  app.horloge = () => new Date(Date.now() + 40 * 24 * 3600 * 1000);
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/seul', headers: h })).statusCode, 401);
  await app.close();
});

test('instance : routesInstance est la seule porte de /api/v1/instance, 401 sans jeton, 403 niveau_insuffisant pour un jeton ordinaire', async () => {
  const app = await monterApp({
    ouvertes: [registerBouchonRoutes],
    instance: [(scope) => { scope.get('/api/v1/instance/x', { config: { portee: 'instance' } }, async () => ({ ok: true })); }],
  });
  await connecter(app, 'antor');
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/instance/x' })).statusCode, 401);
  const id = trouverCompte(app.db, 'antor')!.id;
  const { valeur } = creerJeton(app.db, id, { nom: 'T', dureeJours: 30, acces: { tous: true, niveauTous: 'ecriture' } } as never, app.horloge());
  const res = await app.inject({ method: 'GET', url: '/api/v1/instance/x', headers: { authorization: `Bearer ${valeur}` } });
  assert.equal(res.statusCode, 403);
  assert.equal(res.json().code, 'niveau_insuffisant');
  await app.close();
});

test('app-socle.ts n\'importe aucun module de route ni d\'outil hors les gardes', () => {
  const src = readFileSync(new URL('./app-socle.ts', import.meta.url), 'utf8');
  const imports = [...src.matchAll(/from '(\.[^']+)'/g)].map((m) => m[1]!);
  const routes = imports.filter((i) => /^\.\/routes\//.test(i)).sort() // a pattern, not a folder literal: nothing is read here;
  assert.deepEqual(routes, ['./routes/health.js', './routes/import.js', './routes/session.js']);
  assert.deepEqual(imports.filter((i) => /^\.\/outils\//.test(i) && i !== './outils/registre.js' && i !== './outils/declaration.js'), []);
  assert.ok(!/import\(/.test(src));
});
