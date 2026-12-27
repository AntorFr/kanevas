// ecrans: accueil
// Test of the harness itself (AD-harnais-4, AD-harnais-5): no Playwright means a failure, a stale dist/ is rebuilt.
import assert from 'node:assert/strict';
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { doitReconstruire } from './harnais.test.ts';

/** A throw-away clone for `ensureBuilt`: no `dist/`, and a `build` script that runs `script` (`note(line)` writes the journal). */
function cloneJetable(script: string): { dossier: string; journal: () => string[] } {
  const dossier = mkdtempSync(join(tmpdir(), 'verrou-build-'));
  mkdirSync(join(dossier, 'node_modules'));
  writeFileSync(join(dossier, 'package.json'), JSON.stringify({ scripts: { build: 'node build.cjs' } }));
  writeFileSync(
    join(dossier, 'build.cjs'),
    `const fs = require('node:fs');
const note = (ligne) => fs.appendFileSync('journal', ligne + '\\n');
const produire = () => {
  fs.mkdirSync('dist/public', { recursive: true });
  fs.writeFileSync('dist/server.js', '');
  fs.writeFileSync('dist/public/index.html', '');
};
${script}`,
  );
  const fichier = join(dossier, 'journal');
  return { dossier, journal: () => (existsSync(fichier) ? readFileSync(fichier, 'utf8').split('\n').filter(Boolean) : []) };
}

/** What a process does once it has imported the harness as `h` (`note(line)` writes the journal). */
const APPEL = `h.ensureBuilt(); note('return');`;
/** A failed call, whose process then stays alive: only `ensureBuilt` itself can give the lock back. */
const APPEL_QUI_ECHOUE = `try { h.ensureBuilt(); } catch (e) { console.error(e.message); note('failed'); setInterval(() => {}, 1000); }`;

/** A process of its own that imports the harness and calls `ensureBuilt` in `dossier`. Heads a process group. */
function appelerEnsureBuilt(dossier: string, appel = APPEL) {
  const code = `import(${JSON.stringify(resolve('src/e2e/harnais.test.ts'))}).then((h) => {
    const note = (ligne) => require('node:fs').appendFileSync('journal', ligne + '\\n');
    ${appel}
  }).catch((e) => { console.error(e); process.exit(1); });`;
  const processus = spawn(process.execPath, ['--import', import.meta.resolve('tsx'), '-e', code], {
    cwd: dossier,
    detached: true,
    stdio: ['ignore', 'ignore', 'pipe'],
    // Playwright is looked for from the working directory: keep the repository's, the throw-away clone has none.
    env: { HARNAIS_RACINES_PLAYWRIGHT: [resolve('.'), '/usr/lib/node_modules', '/usr/local/lib/node_modules'].join(':'), ...process.env },
  });
  let erreurs = '';
  processus.stderr!.on('data', (d) => (erreurs += d));
  const fini = new Promise<void>((ok, ko) => {
    processus.on('close', (status, signal) => (status === 0 ? ok() : ko(new Error(`ensureBuilt process ended (${signal ?? status})\n${erreurs}`))));
  });
  fini.catch(() => {});
  const tuer = () => {
    try {
      process.kill(-processus.pid!, 'SIGKILL'); // the group: the process, its npm and the build
    } catch {
      /* already gone */
    }
  };
  return { processus, fini, tuer, erreurs: () => erreurs };
}

describe('harness guards', () => {
  test('two files that find a stale dist/ at once play one build, one after the other', { timeout: 120_000 }, async () => {
    // The products are written at the start of the build: without the lock, the second process takes dist/ for fresh.
    const { dossier, journal } = cloneJetable(`note('start'); produire(); setTimeout(() => note('end'), 3000);`);
    const appels = [appelerEnsureBuilt(dossier), appelerEnsureBuilt(dossier)];
    try {
      await Promise.all(appels.map((a) => a.fini));
      assert.deepEqual(journal(), ['start', 'end', 'return', 'return']);
    } finally {
      appels.forEach((a) => a.tuer());
      rmSync(dossier, { recursive: true, force: true });
    }
  });

  test('a killed build does not hold the next one', { timeout: 120_000 }, async () => {
    // The first build never ends; the next ones write their products at their end only, so dist/ stays missing after the kill.
    const { dossier, journal } = cloneJetable(`const premier = !fs.existsSync('journal');
note('start');
if (premier) setTimeout(() => {}, 600000);
else { produire(); note('end'); }`);
    const appels = [appelerEnsureBuilt(dossier)];
    try {
      const limite = Date.now() + 60_000;
      while (journal().length === 0) {
        assert.ok(Date.now() < limite, 'the first build never started');
        await delay(50);
      }
      appels[0].tuer();
      await assert.rejects(appels[0].fini);
      appels.push(appelerEnsureBuilt(dossier));
      await appels[1].fini;
      assert.deepEqual(journal(), ['start', 'start', 'end', 'return']);
    } finally {
      appels.forEach((a) => a.tuer());
      rmSync(dossier, { recursive: true, force: true });
    }
  });

  test('a failed build does not hold the next one, while its process lives on', { timeout: 120_000 }, async () => {
    const { dossier, journal } = cloneJetable(`const premier = !fs.existsSync('journal');
note('start');
if (premier) { console.log('compilation-cassee-ici'); process.exit(1); }
else { produire(); note('end'); }`);
    const appels = [appelerEnsureBuilt(dossier, APPEL_QUI_ECHOUE)];
    try {
      const limite = Date.now() + 60_000;
      while (!journal().includes('failed')) {
        assert.ok(Date.now() < limite, `the first build never failed\n${appels[0].erreurs()}`);
        await delay(50);
      }
      appels.push(appelerEnsureBuilt(dossier));
      await appels[1].fini;
      assert.deepEqual(journal(), ['start', 'failed', 'start', 'end', 'return']);
      assert.equal(appels[0].processus.exitCode, null, 'the first process is still alive');
      assert.match(appels[0].erreurs(), /npm run build failed:[\s\S]*compilation-cassee-ici/);
    } finally {
      appels.forEach((a) => a.tuer());
      rmSync(dossier, { recursive: true, force: true });
    }
  });

  test('importing the harness without Playwright fails and names it', () => {
    const vide = mkdtempSync(join(tmpdir(), 'sans-pw-'));
    try {
      const r = spawnSync(
        process.execPath,
        ['--import', 'tsx', '-e', `import(${JSON.stringify(resolve('src/e2e/harnais.test.ts'))})`],
        { cwd: resolve('.'), env: { ...process.env, HARNAIS_RACINES_PLAYWRIGHT: vide }, encoding: 'utf8' },
      );
      assert.notEqual(r.status, 0);
      assert.match(r.stderr, /Playwright/);
    } finally {
      rmSync(vide, { recursive: true, force: true });
    }
  });

  test('doitReconstruire: missing, stale, then fresh', () => {
    const d = mkdtempSync(join(tmpdir(), 'build-'));
    try {
      mkdirSync(join(d, 'src'));
      mkdirSync(join(d, 'dist/public'), { recursive: true });
      writeFileSync(join(d, 'src/a.ts'), '');
      assert.equal(doitReconstruire(d), true, 'dist products missing');
      writeFileSync(join(d, 'dist/server.js'), '');
      writeFileSync(join(d, 'dist/public/index.html'), '');
      const t = (s: number) => new Date(Date.now() + s * 1000);
      utimesSync(join(d, 'src/a.ts'), t(-100), t(-100));
      utimesSync(join(d, 'dist/server.js'), t(-50), t(-50));
      utimesSync(join(d, 'dist/public/index.html'), t(-50), t(-50));
      assert.equal(doitReconstruire(d), false, 'dist newer than sources');
      utimesSync(join(d, 'src/a.ts'), t(-10), t(-10));
      assert.equal(doitReconstruire(d), true, 'a source is newer');
      utimesSync(join(d, 'src/a.ts'), t(-100), t(-100));
      utimesSync(join(d, 'dist/public/index.html'), t(-200), t(-200));
      assert.equal(doitReconstruire(d), true, 'index.html older than a source');
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });
});
