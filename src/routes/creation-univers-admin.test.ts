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
const { registerUniversRoutes } = await import('./univers.js');
const monter = () => monterApp({ ouvertes: [registerAuthRoutes], gardees: [registerUniversRoutes] });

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

const MOT = 'Seul l’administrateur peut créer un univers.';
const nbUnivers = (app: App) => (app.db.prepare('SELECT COUNT(*) AS n FROM univers').get() as { n: number }).n;
const creer = (app: App, cookie: string) =>
  app.inject({ method: 'POST', url: '/api/univers', headers: { cookie, 'content-type': 'application/json' }, payload: { nom: 'Orée' } });
const moi = async (app: App, cookie: string) => (await app.inject({ url: '/api/moi', headers: { cookie } })).json();

test('(a) session principale sans parents : 403, aucun univers, peutCreerUnivers faux', async () => {
  const app = await monter();
  const { cookie } = await connecter(app, 'principal', { preferred_username: 'lea', groups: ['joueurs'] });
  const r = await creer(app, cookie);
  assert.equal(r.statusCode, 403);
  assert.ok(r.body.includes(MOT), r.body);
  assert.equal(nbUnivers(app), 0);
  assert.equal((await moi(app, cookie)).peutCreerUnivers, false);
  await app.close();
});

test('(b) session principale avec parents : 201 et peutCreerUnivers vrai', async () => {
  const app = await monter();
  const { cookie } = await connecter(app, 'principal', { preferred_username: 'antor', groups: ['parents'] });
  assert.equal((await moi(app, cookie)).peutCreerUnivers, true);
  const r = await creer(app, cookie);
  assert.equal(r.statusCode, 201);
  assert.equal(r.json().role, 'mj');
  assert.equal(nbUnivers(app), 1);
  await app.close();
});

test('(c) session second, même si le fournisseur envoie parents : 403, aucun univers', async () => {
  const app = await monter();
  const { cookie } = await connecter(app, 'second', { email: 'g@x.org', groups: ['parents'] });
  const r = await creer(app, cookie);
  assert.equal(r.statusCode, 403);
  assert.ok(r.body.includes(MOT));
  assert.equal(nbUnivers(app), 0);
  assert.equal((await moi(app, cookie)).peutCreerUnivers, false);
  await app.close();
});

test('un cookie second forgé avec groupe parents ne crée pas non plus', async () => {
  const app = await monter();
  const { cookie } = await connecter(app, 'principal', { preferred_username: 'vieux', groups: ['parents'] });
  const id = (app.db.prepare("SELECT id FROM comptes WHERE username = 'vieux'").get() as { id: number }).id;
  void cookie;
  const forge = app.signCookie(Buffer.from(JSON.stringify({ id, groups: ['parents'], fournisseur: 'second' })).toString('base64url'));
  const r = await creer(app, `kanevas_session=${forge}`);
  assert.equal(r.statusCode, 403);
  assert.equal(nbUnivers(app), 0);
  await app.close();
});
