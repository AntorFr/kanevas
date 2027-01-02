import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
process.env.OIDC_ISSUER = 'https://idp.example/';
process.env.OIDC_CLIENT_ID = 'kanevas';
process.env.OIDC_CLIENT_SECRET = 'secret';
process.env.OIDC_REDIRECT_URI = 'https://kanevas.example/api/auth/oidc/callback';
process.env.OIDC_SECOND_ISSUER = 'https://invite.example/';
process.env.OIDC_SECOND_CLIENT_ID = 'kanevas-invite';
process.env.OIDC_SECOND_CLIENT_SECRET = 'secret2';
process.env.OIDC_SECOND_REDIRECT_URI = 'https://kanevas.example/api/auth/oidc/second/callback';
process.env.OIDC_SECOND_CLE = 'preferred_username:login';
delete process.env.DB_PATH;

const { monterApp } = await import('../app-socle.js');
const { registerAuthRoutes } = await import('./auth.js');
const monter = () => monterApp({ ouvertes: [registerAuthRoutes] });

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const vraiFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = String(input instanceof Request ? input.url : input);
  const json = (o: object) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  const base = 'https://invite.example';
  if (url === `${base}/.well-known/openid-configuration`) {
    return json({ issuer: `${base}/`, authorization_endpoint: `${base}/authorize`, token_endpoint: `${base}/token`, userinfo_endpoint: `${base}/userinfo`, jwks_uri: `${base}/jwks` });
  }
  if (url === `${base}/token`) {
    const now = Math.floor(Date.now() / 1000);
    const idToken = `${b64({ alg: 'RS256' })}.${b64({ iss: `${base}/`, aud: 'kanevas-invite', sub: 's', iat: now, exp: now + 300 })}.c2ln`;
    return json({ access_token: 'at', token_type: 'Bearer', id_token: idToken, expires_in: 300 });
  }
  if (url === `${base}/userinfo`) return json({ sub: 's', preferred_username: 'lea', email: 'autre@x.org' });
  return vraiFetch(input);
}) as typeof fetch;

test('(g) OIDC_SECOND_CLE=preferred_username:login : le rappel second retrouve le compte par son login, pas par son mail', async () => {
  const app = await monter();
  app.db.prepare("INSERT INTO comptes (username, cree_le) VALUES ('lea', '2026-01-01')").run();
  const login = await app.inject({ url: '/api/auth/oidc/second/login' });
  const state = new URL(String(login.headers.location)).searchParams.get('state');
  const tx = login.cookies.find((c) => c.name === 'kanevas_oidc_tx')!;
  const cb = await app.inject({ url: `/api/auth/oidc/second/callback?code=c&state=${state}`, headers: { cookie: `kanevas_oidc_tx=${tx.value}` } });
  assert.equal(cb.statusCode, 302);
  const s = cb.cookies.find((c) => c.name === 'kanevas_session')!;
  const moi = (await app.inject({ url: '/api/moi', headers: { cookie: `kanevas_session=${s.value}` } })).json();
  assert.equal(moi.identifiant, 'lea');
  assert.equal(moi.fournisseur, 'second');
  assert.equal((app.db.prepare('SELECT COUNT(*) AS n FROM comptes').get() as { n: number }).n, 1);
  assert.equal((app.db.prepare("SELECT email FROM comptes WHERE username = 'lea'").get() as { email: string | null }).email, null);
  await app.close();
});
