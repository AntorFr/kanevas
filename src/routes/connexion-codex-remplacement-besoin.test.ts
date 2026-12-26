// Ensemble test of the Codex connection replacement rule (E-5, admin panel): a new start kills the previous one,
// whose identifier then answers 410 connexion_expiree. Literal expectations only; real routes, stubbed program.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { lireTmp } from './fichiers-temporaires.js';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const HOME = mkdtempSync(join(tmpdir(), 'codex-remplacement-'));
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.KANEVAS_STUB_CODEX = 'connexion';
process.env.KANEVAS_SANS_SEMIS_BATTLEMAP = '1';
process.env.CODEX_HOME = HOME;
delete process.env.DB_PATH;
delete process.env.KANEVAS_SANS_SEMIS;

const { monterApi } = await import('./monde-routes-api.js');
const { semerMondeApi } = await import('./monde-routes-api.js');
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const R = '/api/instance/image/codex';
const PIDS = join(HOME, 'pids-programmes');
const vivant = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function attendre(cond: () => boolean, ms = 15000) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) { if (cond()) return true; await new Promise((r) => setTimeout(r, 100)); }
  return cond();
}

async function monter() {
  rmSync(join(HOME, 'auth.json'), { force: true });
  const app = await monterApi();
  semerMondeApi(app.db);
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'compte=admin' });
  const cookie = `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}`;
  app.connexionCodex.options.programme = { commande: process.execPath, args: ['-e',
    `require('fs').appendFileSync(${JSON.stringify(PIDS)}, process.pid+'\\n');console.log('https://auth.openai.com/codex/device');console.log('ABCD-EFGH');setInterval(()=>{},1000)`] };
  const appel = (methode: 'GET' | 'POST' | 'DELETE', url: string) => app.inject({ method: methode, url, headers: { cookie } });
  return { app, appel };
}

// Fails if a start no longer expires the previous session (two live sessions) or expires the new one.
test('remplacement > trois démarrages successifs : seul le dernier identifiant répond 200, les deux premiers 410 connexion_expiree', async () => {
  const m = await monter();
  try {
  const ids: string[] = [];
  for (let i = 0; i < 3; i++) {
    const r = await m.appel('POST', `${R}/connexion`);
    assert.equal(r.statusCode, 201);
    ids.push((r.json() as Any).connexionId);
  }
  assert.equal(new Set(ids).size, 3);
  for (const vieux of ids.slice(0, 2)) {
    const r = await m.appel('GET', `${R}/connexion/${vieux}`);
    assert.equal(r.statusCode, 410);
    assert.equal((r.json() as Any).code, 'connexion_expiree');
  }
  const dernier = await m.appel('GET', `${R}/connexion/${ids[2]}`);
  assert.equal(dernier.statusCode, 200);
  assert.equal((dernier.json() as Any).etat, 'attente');
  const pids = lireTmp(PIDS).trim().split('\n').map(Number);
  assert.equal(pids.length, 3);
  assert.ok(await attendre(() => !vivant(pids[0]!) && !vivant(pids[1]!)), 'les deux premiers programmes doivent être tués');
  assert.equal(vivant(pids[2]!), true);
  assert.equal((await m.appel('DELETE', `${R}/connexion`)).statusCode, 204);
  assert.equal((await m.appel('GET', `${R}/connexion/${ids[2]}`)).statusCode, 410);
  assert.ok(await attendre(() => !vivant(pids[2]!)), 'annuler tue le programme');
  await m.app.close();
  } finally {
    try { for (const p of lireTmp(PIDS).trim().split('\n').map(Number)) if (vivant(p)) process.kill(p, 'SIGKILL'); } catch { /* none started */ }
  }
}, { timeout: 30000 });
