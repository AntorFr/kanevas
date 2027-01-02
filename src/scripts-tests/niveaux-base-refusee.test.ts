// `tests:ecrans` and `tests:fiche` refuse a missing or unknown {base} with a non-zero exit and a clear
// message, before building or playing anything (no resultats.tap is written).
// The launcher is played in a throw-away copy, never at the root of the repository (AD-avancement-2).
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const racine = fileURLToPath(new URL('../../', import.meta.url));

// The scripts the commit delivers (a proof plays those of `main` over the tree, `tests.outillage`); without a
// git repository, or for a script HEAD does not have, those of the tree.
const copie = mkdtempSync(join(tmpdir(), 'base-refusee-'));
after(() => rmSync(copie, { recursive: true, force: true }));
cpSync(join(racine, 'scripts'), join(copie, 'scripts'), { recursive: true });
try {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: racine, maxBuffer: 1 << 24, stdio: ['ignore', 'pipe', 'ignore'] });
  for (const f of git('ls-files', 'scripts').toString().split('\n').filter((x) => x.endsWith('.mjs'))) {
    try { writeFileSync(join(copie, f), git('show', `HEAD:${f}`)); } catch { /* not in HEAD: the copy stays */ }
  }
} catch { /* not a git repository */ }
symlinkSync(join(racine, 'node_modules'), join(copie, 'node_modules'));
// The launcher lists these two folders before it reads the level.
for (const d of ['src', 'frontend/src']) mkdirSync(join(copie, d), { recursive: true });

const jouer = (...args: string[]) => spawnSync(process.execPath, ['scripts/tests-attestes.mjs', ...args], { cwd: copie, encoding: 'utf8' });
const tap = () => (existsSync(join(copie, 'resultats.tap')) ? statSync(join(copie, 'resultats.tap')).mtimeMs : 0);

describe('niveaux ecrans et fiche : base refusée', () => {
  for (const niveau of ['ecrans', 'fiche']) {
    test(`--${niveau} sans base sort en 2 et le dit`, () => {
      const avant = tap();
      const r = jouer(`--${niveau}`);
      assert.equal(r.status, 2);
      assert.match(r.stderr, new RegExp(`--${niveau} expects a base commit`));
      assert.equal(tap(), avant);
    });
    test(`--${niveau} suivi d'une option n'est pas une base`, () => {
      const r = jouer(`--${niveau}`, '--concurrence', '1');
      assert.equal(r.status, 2);
      assert.match(r.stderr, /expects a base commit/);
    });
    test(`--${niveau} avec une base inconnue sort en 2 et nomme la base`, () => {
      const avant = tap();
      const r = jouer(`--${niveau}`, 'pas-un-commit-0123');
      assert.equal(r.status, 2);
      assert.match(r.stderr, /Unknown base « pas-un-commit-0123 »/);
      assert.equal(tap(), avant);
    });
  }
  test('--ecrans et --local ensemble sont refusés', () => {
    const r = jouer('--local', '--ecrans', 'HEAD');
    assert.equal(r.status, 2);
  });
});
