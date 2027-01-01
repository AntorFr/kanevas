import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const BASE: Record<string, string> = {
  OIDC_ISSUER: 'https://idp.example/',
  OIDC_CLIENT_ID: 'kanevas',
  OIDC_CLIENT_SECRET: 'secret',
  OIDC_REDIRECT_URI: 'https://kanevas.example/api/auth/oidc/callback',
};
const SECOND: Record<string, string> = {
  OIDC_SECOND_ISSUER: 'https://invite.example/',
  OIDC_SECOND_CLIENT_ID: 'kanevas-invite',
  OIDC_SECOND_CLIENT_SECRET: 'secret-tres-secret',
  OIDC_SECOND_REDIRECT_URI: 'https://kanevas.example/api/auth/oidc/second/callback',
};

/** Loads `config/env.ts` in a fresh process (it reads the environment once, at import). */
function charger(variables: Record<string, string>) {
  const env: Record<string, string> = { PATH: process.env.PATH ?? '', NODE_ENV: 'test', ...variables };
  return spawnSync(process.execPath, ['--import', 'tsx', '-e', "await import('./src/config/env.ts')"], { env, encoding: 'utf8' });
}

test('(i) la configuration valide se charge, avec ou sans second', () => {
  assert.equal(charger({ ...BASE, ...SECOND }).status, 0);
  assert.equal(charger({ ...BASE, ...SECOND, OIDC_SECOND_SCOPES: 'openid email', OIDC_SECOND_CLE: 'preferred_username:login', OIDC_SCOPES: 'openid groups', OIDC_CLE: 'email:mail' }).status, 0);
  assert.equal(charger({ ...BASE }).status, 0);
  assert.equal(charger({}).status, 0);
});

test('(i) échecs de démarrage : second sans principal, scopes sans openid, clé mal formée, rappel hors chemin', () => {
  const cas: Array<[string, Record<string, string>]> = [
    ['second sans principal', { ...SECOND }],
    ['second avec un principal incomplet', { ...SECOND, OIDC_ISSUER: BASE.OIDC_ISSUER }],
    ['OIDC_SECOND_SCOPES sans openid', { ...BASE, ...SECOND, OIDC_SECOND_SCOPES: 'profile email' }],
    ['OIDC_SCOPES sans openid', { ...BASE, OIDC_SCOPES: 'profile' }],
    ['OIDC_SECOND_CLE email:autre', { ...BASE, ...SECOND, OIDC_SECOND_CLE: 'email:autre' }],
    ['OIDC_CLE sans champ', { ...BASE, OIDC_CLE: 'email' }],
    ['rappel second hors chemin', { ...BASE, ...SECOND, OIDC_SECOND_REDIRECT_URI: 'https://kanevas.example/api/auth/oidc/callback' }],
  ];
  for (const [nom, vars] of cas) {
    const r = charger(vars);
    assert.notEqual(r.status, 0, nom);
    assert.ok(!(r.stderr + r.stdout).includes('secret-tres-secret'), `${nom} : aucune valeur citée`);
  }
});

test('un jeu second incomplet n’échoue pas, avertit en nommant les variables manquantes sans valeur', () => {
  const { OIDC_SECOND_REDIRECT_URI: _r, OIDC_SECOND_CLIENT_ID: _c, ...partiel } = SECOND;
  const r = charger({ ...BASE, ...partiel });
  assert.equal(r.status, 0);
  const sortie = r.stderr + r.stdout;
  assert.ok(sortie.includes('OIDC_SECOND_REDIRECT_URI') && sortie.includes('OIDC_SECOND_CLIENT_ID'));
  assert.ok(!sortie.includes('secret-tres-secret'));
  // Le second sans principal échoue seulement s'il est complet.
  assert.equal(charger({ ...partiel }).status, 0);
});

test('KANEVAS_STUB refuse toute variable second', () => {
  assert.notEqual(charger({ KANEVAS_STUB: '1', OIDC_SECOND_ISSUER: 'https://invite.example/' }).status, 0);
  assert.notEqual(charger({ KANEVAS_STUB: '1', OIDC_LIBELLE: 'x' }).status, 0);
});
