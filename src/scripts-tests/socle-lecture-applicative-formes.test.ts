import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, afterEach, before, describe, test } from 'node:test';

// AD-sous-systeme-1: the forms by which an application source hands a literal to a read (constant, template, import()).

// The script of the commit under test, not the judge that attestation puts there from origin/main (AD-outillage-1): written beside it so it finds node_modules.
const SCRIPT = resolve('scripts', `niveaux-tests-tete-${process.pid}-${Date.now()}.mjs`);
before(() => { writeFileSync(SCRIPT, execFileSync('git', ['show', 'HEAD:scripts/niveaux-tests.mjs'], { encoding: 'utf8', maxBuffer: 1 << 26 })); });
after(() => { rmSync(SCRIPT, { force: true }); });

const ARBRE: Record<string, string> = {
  'src/services/c.ts': [
    "import { existsSync, readFileSync } from 'node:fs';",
    "const DIR = 'src/data';",
    'export const a = existsSync(DIR);',
    'export const b = readFileSync(`src/x/${1}.json`, \'utf8\');',
    "export const valeur = 'src/db';",
  ].join('\n'),
  'src/services/c.test.ts': "import { a } from './c';\ntest('c', () => { void a; });",
  'src/data/d.txt': 'd',
  'src/x/f.json': '{}',
  'src/services/o.ts': 'export const o = 1;',
  'src/services/o.test.ts': "import { o } from './o';\ntest('o', () => { void o; });",
};

let depots: string[] = [];
afterEach(() => { depots.forEach((d) => rmSync(d, { recursive: true, force: true })); depots = []; });

function socle(modifs: Record<string, string>): string[] {
  const depot = mkdtempSync(join(tmpdir(), 'socle-formes-'));
  depots.push(depot);
  const git = (...a: string[]) => execFileSync('git', a, { cwd: depot, encoding: 'utf8' });
  const ecrire = (f: string, c: string) => { mkdirSync(dirname(join(depot, f)), { recursive: true }); writeFileSync(join(depot, f), c); };
  git('init', '-q');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  for (const [f, c] of Object.entries(ARBRE)) ecrire(f, c);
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

describe('socle : les formes d’une lecture applicative', () => {
  test('une constante reçue par une lecture est une arête', () => {
    assert.deepEqual(socle({ 'src/data/d.txt': 'd2' }), ['src/services/c.test.ts']);
  });

  test('un gabarit reçu par une lecture est une arête', () => {
    assert.deepEqual(socle({ 'src/x/f.json': '{"a":1}' }), ['src/services/c.test.ts']);
  });

  test('un fichier atteint par aucune arête ne rejoue pas le test du littéral valeur', () => {
    assert.deepEqual(socle({ 'src/services/o.ts': 'export const o = 2;' }), ['src/services/o.test.ts']);
  });
});
