// Besoin « connexion publique » : un invité sans identifiant de connexion est nommé par son nom affiché (pseudo, sinon
// identifiant, sinon mail : brief du 20/12, point 5 ; AD-connexion-4) partout où un compte est nommé, et un numéro de
// compte seul ne désigne personne (B-3, AD-connexion-7). Deux fournisseurs simulés ; routes, base et droits réels.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
delete process.env.DB_PATH;
process.env.OIDC_ISSUER = 'https://maison.example/';
process.env.OIDC_CLIENT_ID = 'kanevas';
process.env.OIDC_CLIENT_SECRET = 'secret';
process.env.OIDC_REDIRECT_URI = 'https://kanevas.example/api/auth/oidc/callback';
process.env.OIDC_SECOND_ISSUER = 'https://invites.example/';
process.env.OIDC_SECOND_CLIENT_ID = 'kanevas-invites';
process.env.OIDC_SECOND_CLIENT_SECRET = 'autre-secret';
process.env.OIDC_SECOND_REDIRECT_URI = 'https://kanevas.example/api/auth/oidc/second/callback';
process.env.OIDC_SECOND_SCOPES = 'openid email profile';

const { monterApp } = await import('../app-socle.js');
const { registerAuthRoutes } = await import('./auth.js');
const { registerUniversRoutes } = await import('./univers.js');
const { registerInstanceRoutes } = await import('./instance.js');
const { registerJetonsRoutes } = await import('./jetons.js');
const { registerFichesRoutes } = await import('./fiches.js');
const { registerHistoriqueRoutes } = await import('./historique.js');
const { registerSystemesRoutes } = await import('./systemes.js');
const { enregistrerImportContenu } = await import('./import-contenu.js');

const monter = () =>
  monterApp({
    ouvertes: [registerAuthRoutes],
    api: [enregistrerImportContenu],
    gardees: [
      registerUniversRoutes,
      registerInstanceRoutes,
      registerJetonsRoutes,
      registerFichesRoutes,
      registerHistoriqueRoutes,
      registerSystemesRoutes,
    ],
  });
type App = Awaited<ReturnType<typeof monter>>;

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const userinfo: Record<string, Record<string, unknown>> = {};
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  const json = (o: object) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  const base = url.origin;
  if (url.pathname === '/.well-known/openid-configuration') {
    return json({
      issuer: `${base}/`,
      authorization_endpoint: `${base}/authorize`,
      token_endpoint: `${base}/token`,
      userinfo_endpoint: `${base}/userinfo`,
      jwks_uri: `${base}/jwks`,
    });
  }
  if (url.pathname === '/token') {
    const now = Math.floor(Date.now() / 1000);
    const aud = url.host === 'maison.example' ? 'kanevas' : 'kanevas-invites';
    const id = `${b64({ alg: 'RS256' })}.${b64({ iss: `${base}/`, aud, sub: 's-1', iat: now, exp: now + 300 })}.c2ln`;
    return json({ access_token: 'at', token_type: 'Bearer', id_token: id, expires_in: 300 });
  }
  if (url.pathname === '/userinfo') return json({ sub: 's-1', ...userinfo[url.host] });
  return new Response('unknown', { status: 404 });
}) as typeof fetch;

async function connecter(app: App, fournisseur: 'maison' | 'invites', info: Record<string, unknown>) {
  userinfo[`${fournisseur}.example`] = info;
  const base = fournisseur === 'maison' ? '/api/auth/oidc' : '/api/auth/oidc/second';
  const login = await app.inject({ url: `${base}/login` });
  const state = new URL(String(login.headers.location)).searchParams.get('state');
  const tx = login.cookies.find((c) => c.name === 'kanevas_oidc_tx')!;
  const retour = await app.inject({ url: `${base}/callback?code=c&state=${state}`, headers: { cookie: `kanevas_oidc_tx=${tx.value}` } });
  assert.equal(retour.statusCode, 302, retour.body);
  return { cookie: `kanevas_session=${retour.cookies.find((c) => c.name === 'kanevas_session')!.value}` };
}

const MAIL = 'zoe@invites.example';

/** The admin (from home) owns a universe; a guest signed in by code, without a login, is one of its GMs. */
async function monde() {
  const app = await monter();
  const admin = await connecter(app, 'maison', { preferred_username: 'maitre', groups: ['parents'] });
  const invite = await connecter(app, 'invites', { email: MAIL });
  const appel = (h: { cookie: string }, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url, headers: h, payload });
  const univers = (await appel(admin, 'POST', '/api/univers', { nom: 'Lame' })).json().id as number;
  const ajout = await appel(admin, 'POST', `/api/univers/${univers}/membres`, { username: MAIL, role: 'mj' });
  assert.equal(ajout.statusCode, 201, ajout.body);
  const inviteId = ajout.json().compteId as number;
  /** A token of the guest, then what the import API says about its account. */
  const compteDeLApi = async () => {
    const cree = await appel(invite, 'POST', '/api/compte/jetons', {
      nom: 'script',
      dureeJours: 30,
      acces: { tous: true, niveauTous: 'ecriture' },
    });
    assert.equal(cree.statusCode, 201, cree.body);
    const contexte = await app.inject({ url: `/api/v1/univers/${univers}`, headers: { authorization: `Bearer ${cree.json().valeur}` } });
    assert.equal(contexte.statusCode, 200, contexte.body);
    return contexte.json().compte as { id: number; username: string | null };
  };
  return { app, admin, invite, appel, univers, inviteId, compteDeLApi };
}

test('AD-connexion-4 · l’API par jeton nomme le compte d’un invité sans identifiant de connexion par son mail, puis par son pseudo', async () => {
  const { app, invite, appel, inviteId, compteDeLApi } = await monde();
  const sansPseudo = await compteDeLApi();
  assert.deepEqual(sansPseudo, { id: inviteId, username: 'zoe@invites.example' });
  assert.equal((await appel(invite, 'PATCH', '/api/moi', { pseudo: 'Zoé' })).statusCode, 200);
  const avecPseudo = await compteDeLApi();
  assert.deepEqual(avecPseudo, { id: inviteId, username: 'Zoé' });
  await app.close();
});

test('AD-connexion-4 · membres, jetons, historique et MJ d’un système nomment l’invité par son pseudo, sans son mail', async () => {
  const { app, admin, invite, appel, univers, inviteId } = await monde();
  assert.equal((await appel(invite, 'PATCH', '/api/moi', { pseudo: 'Zoé' })).statusCode, 200);
  assert.equal((await appel(invite, 'POST', `/api/univers/${univers}/fiches`, { titre: 'Port-Sel', type: 'lieu' })).statusCode, 201);
  const jeton = await appel(invite, 'POST', '/api/compte/jetons', { nom: 'script', dureeJours: 30, acces: { tous: true, niveauTous: 'lecture' } });
  assert.equal(jeton.statusCode, 201, jeton.body);
  const systeme = await appel(invite, 'POST', `/api/univers/${univers}/systeme-nouveau`, { nom: 'Zeta' });
  assert.equal(systeme.statusCode, 201, systeme.body);
  const mj = await appel(admin, 'POST', `/api/instance/systemes/${systeme.json().id}/membres`, { username: MAIL });
  assert.equal(mj.statusCode, 201, mj.body);
  assert.ok(!mj.body.includes('zoe@invites.example'), mj.body);

  const lire = async (h: { cookie: string }, url: string) => {
    const r = await appel(h, 'GET', url);
    assert.equal(r.statusCode, 200, `${url} ${r.body}`);
    assert.ok(!r.body.includes('zoe@invites.example'), `${url} ${r.body}`);
    return r.json();
  };
  const membres = await lire(admin, `/api/univers/${univers}/membres`);
  assert.equal(membres.find((m: { compteId: number }) => m.compteId === inviteId).nom, 'Zoé');
  const instance = await lire(admin, `/api/instance/univers/${univers}/membres`);
  assert.ok(JSON.stringify(instance).includes('"nom":"Zoé"'), JSON.stringify(instance));
  const jetons = await lire(admin, '/api/instance/jetons');
  assert.equal(jetons.jetons.find((j: { compteId: number }) => j.compteId === inviteId).proprietaire, 'Zoé');
  const historique = await lire(admin, `/api/univers/${univers}/historique`);
  assert.ok(JSON.stringify(historique).includes(`"compte":{"id":${inviteId},"username":"Zoé"}`), JSON.stringify(historique));
  const sys = await lire(admin, `/api/systemes/${systeme.json().id}`);
  assert.deepEqual(sys.mj, [{ compteId: inviteId, username: 'Zoé' }]);
  await app.close();
});

test('B-3 · par les routes d’un membre, le numéro d’un compte non membre répond comme un numéro inconnu et n’ajoute personne', async () => {
  const { app, admin, appel, univers } = await monde();
  await connecter(app, 'invites', { email: 'autre@invites.example' });
  const autre = (app.db.prepare('SELECT id FROM comptes WHERE email = ?').get('autre@invites.example') as { id: number }).id;
  const membres = () => app.db.prepare('SELECT compte_id, role FROM membres WHERE univers_id = ? ORDER BY compte_id').all(univers);
  const avant = membres();
  assert.equal(avant.length, 2);
  for (const base of [`/api/univers/${univers}/membres`, `/api/instance/univers/${univers}/membres`]) {
    for (const [method, corps] of [['PATCH', { role: 'joueur' }], ['DELETE', undefined]] as const) {
      const existant = await appel(admin, method, `${base}/${autre}`, corps);
      const inconnu = await appel(admin, method, `${base}/999999`, corps);
      assert.equal(existant.statusCode, 404, `${method} ${base} ${existant.body}`);
      assert.equal(existant.body, inconnu.body, `${method} ${base}`);
      assert.ok(!existant.body.includes('autre@invites.example'), existant.body);
    }
  }
  assert.deepEqual(membres(), avant);
  await app.close();
});

test('AD-connexion-4 · l’auteur d’un compte-rendu et le responsable d’un système sont nommés par le pseudo d’un invité, sans son mail', async () => {
  const { registerSuiviRoutes } = await import('./suivi.js');
  const { registerOutilsRoutes } = await import('./outils.js');
  const app = await monterApp({
    ouvertes: [registerAuthRoutes],
    gardees: [registerUniversRoutes, registerFichesRoutes, registerSuiviRoutes, registerSystemesRoutes, registerOutilsRoutes],
  });
  const admin = await connecter(app, 'maison', { preferred_username: 'maitre', groups: ['parents'] });
  const invite = await connecter(app, 'invites', { email: MAIL });
  const appel = (h: { cookie: string }, method: 'GET' | 'POST' | 'PATCH', url: string, payload?: object) =>
    app.inject({ method, url, headers: h, payload });
  const univers = (await appel(admin, 'POST', '/api/univers', { nom: 'Lame' })).json().id as number;
  const ajout = await appel(admin, 'POST', `/api/univers/${univers}/membres`, { username: MAIL, role: 'joueur' });
  assert.equal(ajout.statusCode, 201, ajout.body);
  const inviteId = ajout.json().compteId as number;
  assert.equal((await appel(invite, 'PATCH', '/api/moi', { pseudo: 'Zoé' })).statusCode, 200);

  const campagne = await appel(admin, 'POST', `/api/univers/${univers}/fiches`, { titre: 'Les Marches', type: 'aventure', sousType: 'Campagne', sections: [{ titre: 'Présentation', joueursLisent: true }] });
  assert.equal(campagne.statusCode, 201, campagne.body);
  const cr = await appel(invite, 'POST', `/api/univers/${univers}/comptes-rendus`, {
    campagneId: campagne.json().id,
    titre: 'La nuit du port',
    texte: 'Nous avons fui.',
  });
  assert.equal(cr.statusCode, 201, cr.body);
  const liste = await appel(admin, 'GET', `/api/univers/${univers}/comptes-rendus`);
  assert.equal(liste.statusCode, 200, liste.body);
  assert.deepEqual(liste.json().comptesRendus.map((c: { titre: string; auteur: string }) => [c.titre, c.auteur]), [['La nuit du port', 'Zoé']]);
  assert.ok(!liste.body.includes(MAIL), liste.body);

  // The guest becomes the GM, creates a system and is its responsible.
  assert.equal((await appel(admin, 'PATCH', `/api/univers/${univers}/membres/${inviteId}`, { role: 'mj' })).statusCode, 200);
  const systeme = await appel(invite, 'POST', `/api/univers/${univers}/systeme-nouveau`, { nom: 'Zeta' });
  assert.equal(systeme.statusCode, 201, systeme.body);
  const responsable = await appel(invite, 'GET', `/api/systemes/${systeme.json().id}/responsable`);
  assert.equal(responsable.statusCode, 200, responsable.body);
  assert.deepEqual(responsable.json().responsable, { id: inviteId, nom: 'Zoé', vousEtes: true });
  assert.ok(!responsable.body.includes(MAIL), responsable.body);
  await app.close();
});
