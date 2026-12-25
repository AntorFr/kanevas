import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, afterEach, before, describe, test } from 'node:test';

// AD-sous-systeme-1: `exec` / `execSync` are a launch only when called bare or through a namespace bound to node:child_process;
// `.exec(…)` on any other object (a regular expression) is neither a launch nor a doubt.

// The script of the commit under test, not the judge that attestation puts there from origin/main (AD-outillage-1): written beside it so it finds node_modules.
const SCRIPT = resolve('scripts', `niveaux-tests-exec-${process.pid}-${Date.now()}.mjs`);
before(() => { writeFileSync(SCRIPT, execFileSync('git', ['show', 'HEAD:scripts/niveaux-tests.mjs'], { encoding: 'utf8', maxBuffer: 1 << 26 })); });
after(() => { rmSync(SCRIPT, { force: true }); });

const ARBRE: Record<string, string> = {
  'src/services/m.ts': [
    "const RE = /src=\"(.*)\"/;",
    "export function lire(x: Map<string, string>) { return RE.exec(String(x.get('src'))); }",
  ].join('\n'),
  'src/services/m.test.ts': "import { lire } from './m';\ntest('m', () => { void lire; });",
  'src/services/autre.ts': 'export const autre = 1;',
  'src/services/autre.test.ts': "import { autre } from './autre';\ntest('a', () => { void autre; });",
  'src/lisible/dossier.txt': 'x',
};

let depots: string[] = [];
afterEach(() => { depots.forEach((d) => rmSync(d, { recursive: true, force: true })); depots = []; });

function socle(modifs: Record<string, string>, depart: Record<string, string> = {}): string[] {
  const depot = mkdtempSync(join(tmpdir(), 'socle-exec-'));
  depots.push(depot);
  const git = (...a: string[]) => execFileSync('git', a, { cwd: depot, encoding: 'utf8' });
  const ecrire = (f: string, c: string) => { mkdirSync(dirname(join(depot, f)), { recursive: true }); writeFileSync(join(depot, f), c); };
  git('init', '-q');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  for (const [f, c] of Object.entries({ ...ARBRE, ...depart })) ecrire(f, c);
  git('add', '-A');
  git('commit', '-qm', 'depart');
  const base = git('rev-parse', 'HEAD').trim();
  for (const [f, c] of Object.entries(modifs)) ecrire(f, c);
  git('add', '-A');
  git('commit', '-qm', 'change');
  const r = spawnSync(process.execPath, [SCRIPT, '--liste', 'socle', base], { cwd: depot, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.split('\n').filter(Boolean);
}

describe('socle : exec', () => {
  test('la méthode exec d’une expression régulière n’est pas un lancement', () => {
    assert.deepEqual(socle({ 'src/services/autre.ts': 'export const autre = 2;' }), ['src/services/autre.test.ts']);
  });

  test('exec d’un espace de noms de node:child_process, d’argument calculé, reste un doute', () => {
    const lance = "import * as cp from 'node:child_process';\ntest('l', () => { const cmd = String(process.argv[2]); cp.exec(cmd); });";
    const choisis = socle({ 'src/services/autre.ts': 'export const autre = 2;' }, { 'src/services/lance.test.ts': lance });
    assert.deepEqual(choisis, ['src/services/autre.test.ts', 'src/services/lance.test.ts']);
  });
});
