// Ensemble test of « kanevas-connexion-codex » (critère de sortie): nothing but the address and the code leaves the program,
// neither towards the screen nor towards the logs. The server logger writes to the file descriptors, so the scenario runs in a
// child process (this same file, flagged by an environment variable) whose stdout and stderr the test reads whole.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const R = '/api/instance/image/codex';
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function scenarioEnfant() {
  const { monterApi } = await import('./monde-routes-api.js');
  const app = await monterApi();
  const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'compte=admin' });
  const cookie = `kanevas_session=${res.cookies.find((x) => x.name === 'kanevas_session')!.value}`;
  app.connexionCodex.options.programme = {
    commande: process.execPath,
    args: ['-e', "console.log('https://auth.openai.com/codex/device');console.log('ABCD-EFGH');console.log('sk-JOURNALSECRET');console.error('DIAGSECRET');setTimeout(()=>process.exit(1),500)"],
  };
  const d = (await app.inject({ method: 'POST', url: `${R}/connexion`, headers: { cookie } })).json();
  for (let i = 0; i < 20; i++) {
    const r = await app.inject({ method: 'GET', url: `${R}/connexion/${d.connexionId}`, headers: { cookie } });
    if (r.json().etat === 'echouee') break;
    await pause(300);
  }
  await app.inject({ method: 'DELETE', url: R, headers: { cookie } });
  await pause(200);
  await app.close();
}

if (process.env.CODEX_JOURNAUX_ENFANT === '1') {
  await scenarioEnfant();
  process.exit(0);
}

// Fails if the service logs what the program printed (diagnostic line, token-looking line) or the code itself.
test('exclusion > ni le diagnostic du programme ni le code ne passent dans les journaux, programme en échec', () => {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.DB_PATH;
  delete env.KANEVAS_SANS_SEMIS;
  const r = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(import.meta.url)], {
    encoding: 'utf8',
    timeout: 60000,
    env: {
      ...env,
      CODEX_JOURNAUX_ENFANT: '1',
      NODE_ENV: 'development',
      KANEVAS_STUB: '1',
      KANEVAS_STUB_CODEX: 'connexion',
      KANEVAS_SANS_SEMIS_BATTLEMAP: '1',
      CODEX_HOME: mkdtempSync(join(tmpdir(), 'codex-journaux-')),
    },
  });
  assert.equal(r.status, 0, r.stderr);
  const journal = `${r.stdout}\n${r.stderr}`;
  assert.ok(journal.includes('/api/instance/image/codex/connexion'), `le journal doit avoir capté les requêtes : ${journal.slice(0, 300)}`);
  for (const secret of ['JOURNALSECRET', 'DIAGSECRET', 'ABCD-EFGH']) assert.ok(!journal.includes(secret), `« ${secret} » dans les journaux`);
}, { timeout: 90000 });
