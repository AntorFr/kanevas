import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
process.env.OIDC_ISSUER = 'https://idp.example/';
process.env.OIDC_CLIENT_ID = 'kanevas';
process.env.OIDC_CLIENT_SECRET = 'secret';
process.env.OIDC_REDIRECT_URI = 'https://kanevas.example/api/auth/oidc/callback';
// Three of the four identity variables of the second: it is absent, with a warning that names them (never a value).
process.env.OIDC_SECOND_ISSUER = 'https://invite.example/';
process.env.OIDC_SECOND_CLIENT_ID = 'kanevas-invite';
process.env.OIDC_SECOND_CLIENT_SECRET = 'secret-tres-secret';
delete process.env.OIDC_SECOND_REDIRECT_URI;
delete process.env.DB_PATH;

const avertissements: string[] = [];
const avertir = console.warn;
console.warn = (...a: unknown[]) => { avertissements.push(a.join(' ')); };
const { monterApp } = await import('../app-socle.js');
const { registerAuthRoutes } = await import('./auth.js');
const monter = () => monterApp({ ouvertes: [registerAuthRoutes] });
console.warn = avertir;

test('(h) second incomplet : pas de /connexion, GET / → login principal, routes second 404, avertissement sans valeur', async () => {
  const app = await monter();
  assert.equal((await app.inject({ url: '/' })).headers.location, '/api/auth/oidc/login');
  assert.equal((await app.inject({ url: '/connexion' })).statusCode, 302); // sans session : la garde renvoie au login
  assert.equal((await app.inject({ url: '/connexion' })).headers.location, '/api/auth/oidc/login');
  for (const url of ['/api/auth/oidc/second/login', '/api/auth/oidc/second/callback?code=x&state=y']) {
    assert.equal((await app.inject({ url })).statusCode, 404, url);
  }
  const msg = avertissements.join('\n');
  assert.ok(msg.includes('OIDC_SECOND_REDIRECT_URI'));
  assert.ok(!msg.includes('secret-tres-secret') && !msg.includes('invite.example'));
  await app.close();
});
