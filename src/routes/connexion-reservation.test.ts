// AD-connexion-10, B-connexion-9 / -11 through the doors: simulated providers, the real routes.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
process.env.OIDC_ISSUER = 'https://idp.example/';
process.env.OIDC_CLIENT_ID = 'kanevas';
process.env.OIDC_CLIENT_SECRET = 'secret';
process.env.OIDC_REDIRECT_URI = 'https://kanevas.example/api/auth/oidc/callback';
process.env.OIDC_LIBELLE = 'À la maison <b>';
process.env.OIDC_SECOND_ISSUER = 'https://invite.example/';
process.env.OIDC_SECOND_CLIENT_ID = 'kanevas-invite';
process.env.OIDC_SECOND_CLIENT_SECRET = 'secret2';
process.env.OIDC_SECOND_REDIRECT_URI = 'https://kanevas.example/api/auth/oidc/second/callback';
process.env.OIDC_SECOND_SCOPES = 'openid email';
process.env.OIDC_SECOND_LIBELLE = 'Code par email';
delete process.env.DB_PATH;

const { monterApp } = await import('../app-socle.js');
const { registerAuthRoutes } = await import('./auth.js');
const { registerInstanceRoutes } = await import('./instance.js');
const { registerUniversRoutes } = await import('./univers.js');
const monter = () => monterApp({ ouvertes: [registerAuthRoutes], gardees: [registerUniversRoutes, registerInstanceRoutes] });

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
type Info = Record<string, unknown>;
const etat: { userinfo: Record<string, Info>; idClaims: Record<string, Info>; appels: string[]; discoveryDown: Set<string> } = {
  userinfo: {},
  idClaims: {},
  appels: [],
  discoveryDown: new Set(),
};

// Two simulated issuers: discovery, token and userinfo (the id_token signature is not checked by the code flow).
const vraiFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = String(input instanceof Request ? input.url : input);
  const json = (o: object) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  for (const host of ['idp.example', 'invite.example']) {
    const base = `https://${host}`;
    if (!url.startsWith(base)) continue;
    if (url.endsWith('/.well-known/openid-configuration')) {
      if (etat.discoveryDown.has(host)) return new Response('down', { status: 503 });
      return json({
        issuer: `${base}/`,
        authorization_endpoint: `${base}/authorize`,
        token_endpoint: `${base}/token`,
        userinfo_endpoint: `${base}/userinfo`,
        jwks_uri: `${base}/jwks`,
      });
    }
    if (url === `${base}/token`) {
      etat.appels.push(url);
      const now = Math.floor(Date.now() / 1000);
      const aud = host === 'idp.example' ? 'kanevas' : 'kanevas-invite';
      const idToken = `${b64({ alg: 'RS256' })}.${b64({
        iss: `${base}/`, aud, sub: 'sub-1', iat: now, exp: now + 300, ...(etat.idClaims[host] ?? {}),
      })}.c2ln`;
      return json({ access_token: 'at', token_type: 'Bearer', id_token: idToken, expires_in: 300 });
    }
    if (url === `${base}/userinfo`) return json({ sub: 'sub-1', ...(etat.userinfo[host] ?? {}) });
  }
  return vraiFetch(input);
}) as typeof fetch;

type App = Awaited<ReturnType<typeof monter>>;
const PREFIXE = { principal: '/api/auth/oidc', second: '/api/auth/oidc/second' } as const;
const HOTE = { principal: 'idp.example', second: 'invite.example' } as const;

async function ouvrir(app: App, f: 'principal' | 'second') {
  const login = await app.inject({ method: 'GET', url: `${PREFIXE[f]}/login` });
  assert.equal(login.statusCode, 302);
  const state = new URL(String(login.headers.location)).searchParams.get('state')!;
  const tx = login.cookies.find((c) => c.name === 'kanevas_oidc_tx')!;
  assert.ok(state && tx);
  return { login, state, tx: `kanevas_oidc_tx=${tx.value}` };
}

async function rappel(app: App, f: 'principal' | 'second', cookie: string, state: string) {
  return app.inject({ method: 'GET', url: `${PREFIXE[f]}/callback?code=c&state=${state}`, headers: { cookie } });
}

async function connecter(app: App, f: 'principal' | 'second', info: Info, idClaims: Info = {}) {
  etat.userinfo[HOTE[f]] = info;
  etat.idClaims[HOTE[f]] = idClaims;
  const { state, tx } = await ouvrir(app, f);
  const cb = await rappel(app, f, tx, state);
  return { cb, cookie: (() => { const s = cb.cookies.find((c) => c.name === 'kanevas_session'); return s ? `kanevas_session=${s.value}` : ''; })() };
}

type Cookie = string;
const patch = (app: App, cookie: Cookie, payload: Record<string, unknown>) =>
  app.inject({ method: 'PATCH', url: '/api/moi', headers: { cookie }, payload });
const moi = async (app: App, cookie: Cookie) => (await app.inject({ url: '/api/moi', headers: { cookie } })).json();
const idDe = async (app: App, cookie: Cookie) => {
  const m = await moi(app, cookie);
  return (app.db.prepare('SELECT id FROM comptes WHERE nom_affiche = ?').get(m.nom) as { id: number }).id;
};

test('login quitté : un invité ne le prend pas, le fournisseur principal rouvre le compte de Marie, sur l’horloge de l’application', async () => {
  const app = await monter();
  let jour = 0;
  app.horloge = () => new Date(Date.parse('2026-06-01T00:00:00Z') + jour * 86_400_000);
  const marie = (await connecter(app, 'principal', { preferred_username: 'marie' })).cookie;
  const id = await idDe(app, marie);
  assert.equal((await patch(app, marie, { login: 'marie-lou' })).statusCode, 200);
  const invite = (await connecter(app, 'second', { email: 'invite@x.org' })).cookie;
  const res = await patch(app, invite, { login: 'marie' });
  assert.equal(res.statusCode, 409);
  assert.equal(res.json().champ, 'login');
  jour = 20;
  const retour = (await connecter(app, 'principal', { preferred_username: 'marie' })).cookie;
  assert.equal(await idDe(app, retour), id);
  assert.equal((await moi(app, retour)).username, 'marie-lou');
  jour = 49;
  assert.equal((await patch(app, invite, { login: 'marie' })).statusCode, 409);
  jour = 51;
  assert.equal((await patch(app, invite, { login: 'marie' })).statusCode, 200);
  await app.close();
});

test('mail quitté : même enchaînement par le second fournisseur', async () => {
  const app = await monter();
  const invitee = (await connecter(app, 'second', { email: 'g@x.org' })).cookie;
  const id = await idDe(app, invitee);
  assert.equal((await patch(app, invitee, { mail: 'h@x.org' })).statusCode, 200);
  const autre = (await connecter(app, 'second', { email: 'autre@x.org' })).cookie;
  const res = await patch(app, autre, { mail: 'g@x.org' });
  assert.equal(res.statusCode, 409);
  assert.equal(res.json().champ, 'mail');
  const retour = (await connecter(app, 'second', { email: 'g@x.org' })).cookie;
  assert.equal(await idDe(app, retour), id);
  assert.equal((await moi(app, retour)).mail, 'h@x.org');
  await app.close();
});

test('pseudo sur deux lignes → 400 ; une valeur réservée ne nomme personne à l’ajout d’un membre', async () => {
  const app = await monter();
  const admin = (await connecter(app, 'principal', { preferred_username: 'maitre', groups: ['parents'] })).cookie;
  const res = await patch(app, admin, { pseudo: 'a\nb' });
  assert.equal(res.statusCode, 400);
  assert.equal(res.json().champ, 'pseudo');
  const univers = await app.inject({ method: 'POST', url: '/api/univers', headers: { cookie: admin }, payload: { nom: 'Brume', description: '' } });
  assert.equal(univers.statusCode, 201);
  const marie = (await connecter(app, 'principal', { preferred_username: 'marie' })).cookie;
  assert.equal((await patch(app, marie, { login: 'marie-lou' })).statusCode, 200);
  const uid = (app.db.prepare('SELECT id FROM univers').get() as { id: number }).id;
  const ajout = await app.inject({ method: 'POST', url: `/api/univers/${uid}/membres`, headers: { cookie: admin }, payload: { username: 'marie', role: 'joueur' } });
  assert.equal(ajout.statusCode, 400, ajout.body);
  assert.ok(ajout.body.includes('Ce compte ne s') && ajout.body.includes('jamais connect'), ajout.body);
  assert.equal((app.db.prepare('SELECT COUNT(*) AS n FROM membres').get() as { n: number }).n, 1);
  await app.close();
});

test('une connexion efface les lignes échues qu’elle rencontre', async () => {
  const app = await monter();
  const marie = (await connecter(app, 'principal', { preferred_username: 'marie' })).cookie;
  assert.equal((await patch(app, marie, { login: 'marie-lou' })).statusCode, 200);
  const valeurs = () => app.db.prepare('SELECT valeur FROM cles_connexion').all().map((l) => (l as { valeur: string }).valeur);
  assert.deepEqual(valeurs(), ['marie']);
  app.horloge = () => new Date(Date.now() + 31 * 86_400_000);
  const second = (await connecter(app, 'second', { email: 'z@x.org' })).cookie;
  assert.ok(second);
  assert.deepEqual(valeurs(), ['z@x.org']);
  await app.close();
});

test('les lignes échues sont aussi effacées toutes les 24 heures, sans connexion ni écriture', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const app = await monter();
  const marie = (await connecter(app, 'principal', { preferred_username: 'marie' })).cookie;
  assert.equal((await patch(app, marie, { login: 'marie-lou' })).statusCode, 200);
  const lignes = () => (app.db.prepare('SELECT COUNT(*) AS n FROM cles_connexion').get() as { n: number }).n;
  app.horloge = () => new Date(Date.now() + 31 * 86_400_000);
  t.mock.timers.tick(24 * 60 * 60 * 1000 - 1);
  assert.equal(lignes(), 1);
  t.mock.timers.tick(1);
  assert.equal(lignes(), 0);
  await app.close();
});
