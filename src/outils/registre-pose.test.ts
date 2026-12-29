import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

// Each case runs in its own process: the registry is a module-level list, a pose must not leak between cases.
function lancer(code: string): unknown {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && !/^(NODE_ENV|KANEVAS_STUB|OIDC_)/.test(k)) env[k] = v;
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code],
    { env: { ...env, NODE_ENV: 'test' }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop()!);
}

const NOMS = ['essai', 'swn', 'battlemap', 'table'];

test('registre posé : semerBouchon pose tous les modules, même sur une base déjà semée', () => {
  const res = lancer(`const { migrate, openDb } = await import('./src/db/db.js');
    const { semerBouchon } = await import('./src/bouchon/depart.js');
    const { modulesActifs } = await import('./src/outils/registre.js');
    const avant = modulesActifs().map((m) => m.nom);
    const db = openDb(':memory:'); migrate(db);
    semerBouchon(db);
    const premier = modulesActifs().map((m) => m.nom);
    const second = semerBouchon(db);
    console.log(JSON.stringify({ avant, premier, second, apres: modulesActifs().map((m) => m.nom) }));`);
  assert.deepEqual(res, { avant: [], premier: NOMS, second: false, apres: NOMS });
});

test('registre posé : buildApp pose tous les modules avant de démarrer', () => {
  const res = lancer(`const { modulesActifs } = await import('./src/outils/registre.js');
    const avant = modulesActifs().map((m) => m.nom);
    const { buildApp } = await import('./src/app.js');
    const app = await buildApp();
    const apres = modulesActifs().map((m) => m.nom);
    await app.close();
    console.log(JSON.stringify({ avant, apres }));`);
  assert.deepEqual(res, { avant: [], apres: NOMS });
});
