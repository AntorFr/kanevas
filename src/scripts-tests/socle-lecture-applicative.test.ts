import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, afterEach, before, describe, test } from 'node:test';

// AD-sous-systeme-1: in an application source a literal is an edge only when it builds a path that a read, a launch or an import() receives.

// The script of the commit under test, not the judge that attestation puts there from origin/main (AD-outillage-1): written beside it so it finds node_modules.
const SCRIPT = resolve('scripts', `niveaux-tests-tete-${process.pid}-${Date.now()}.mjs`);
before(() => { writeFileSync(SCRIPT, execFileSync('git', ['show', 'HEAD:scripts/niveaux-tests.mjs'], { encoding: 'utf8', maxBuffer: 1 << 26 })); });
after(() => { rmSync(SCRIPT, { force: true }); });

const ARBRE: Record<string, string> = {
  'src/services/m.ts': [
    "import { readdirSync } from 'node:fs';",
    "import { join } from 'node:path';",
    "export const dossier = 'src';",
    "export const migrations = readdirSync(join(import.meta.dirname, '../db/migrations'));",
  ].join('\n'),
  'src/services/m.test.ts': "import { dossier } from './m';\ntest('m', () => { void dossier; });",
  'src/db/migrations/0001.sql': 'create table t (id integer);',
  'src/services/autre.ts': 'export const autre = 1;',
  'src/services/autre.test.ts': "import { autre } from './autre';\ntest('a', () => { void autre; });",
};

let depots: string[] = [];
afterEach(() => { depots.forEach((d) => rmSync(d, { recursive: true, force: true })); depots = []; });

function socle(modifs: Record<string, string>): string[] {
  const depot = mkdtempSync(join(tmpdir(), 'socle-lecture-'));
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

describe('socle : la lecture d’une source applicative', () => {
  test('le littéral qui construit un chemin lu est une arête', () => {
    assert.deepEqual(socle({ 'src/db/migrations/0001.sql': 'create table t (id integer, n text);' }), ['src/services/m.test.ts']);
  });

  test('un littéral qui n’est qu’une valeur n’en est pas une', () => {
    assert.deepEqual(socle({ 'src/services/autre.ts': 'export const autre = 2;' }), ['src/services/autre.test.ts']);
  });
});

// Documentation read by tests (AD-doc-lue-1 and 2): its own tree, the same copy of the script.
const ecranLit = (ligne: string) => `// ecrans: fiche\nimport { readFileSync } from 'node:fs';\n${ligne}`;

const DOC_LUE: Record<string, string> = {
  'frontend/src/ecrans/fiche.tsx': 'export default {};',
  'docs/note.md': 'x',
  'src/e2e/chemin.test.ts': ecranLit("test('p', () => { readFileSync('docs/seule.md', 'utf8'); });"),
  'src/e2e/aide.ts': "import { readdirSync } from 'node:fs';\nexport const pages = () => readdirSync('docs/dossier');",
  'src/e2e/dossier.test.ts': "// ecrans: fiche\nimport { pages } from './aide';\ntest('d', () => { pages(); });",
  'src/e2e/titre.test.ts': "// ecrans: fiche\ntest('the values of docs/charte.md', () => {});\ntest(`again docs/charte.md ${1}`, () => {});",
  'src/e2e/copie.test.ts': "// ecrans: fiche\ntest('c', () => { for (const f of ['src', 'docs']) void f; });",
  'src/services/hors.test.ts': "import { readFileSync } from 'node:fs';\ntest('h', () => { readFileSync('docs/hors.md', 'utf8'); });",
  'docs/seule.md': 'x',
  'docs/dossier/une.md': 'x',
  'docs/charte.md': 'x',
  'docs/hors.md': 'x',
  'docs/maquettes/nav.css': 'a{}',
};

/** Commits the tree, applies `modifs` (null removes the file) and returns the socle list of that change. */
function docLue(modifs: Record<string, string | null>): string[] {
  const depot = mkdtempSync(join(tmpdir(), 'socle-doc-'));
  depots.push(depot);
  const git = (...a: string[]) => execFileSync('git', a, { cwd: depot, encoding: 'utf8' });
  const ecrire = (f: string, c: string) => { mkdirSync(dirname(join(depot, f)), { recursive: true }); writeFileSync(join(depot, f), c); };
  git('init', '-q');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  for (const [f, c] of Object.entries(DOC_LUE)) ecrire(f, c);
  git('add', '-A');
  git('commit', '-qm', 'depart');
  const base = git('rev-parse', 'HEAD').trim();
  for (const [f, c] of Object.entries(modifs)) {
    if (c === null) git('rm', '-q', f);
    else ecrire(f, c);
  }
  git('add', '-A');
  git('commit', '-qm', 'change');
  const r = spawnSync(process.execPath, [SCRIPT, '--liste', 'socle', base], { cwd: depot, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.split('\n').filter(Boolean);
}

describe('socle : la doc lue', () => {
  test('une page nommée par son chemin : le test d’écran qui la lit', () => {
    assert.deepEqual(docLue({ 'docs/seule.md': 'y' }), ['src/e2e/chemin.test.ts']);
  });

  test('un dossier lu par une aide de src/e2e : le test d’écran, page modifiée ou ajoutée', () => {
    assert.deepEqual(docLue({ 'docs/dossier/une.md': 'y' }), ['src/e2e/dossier.test.ts']);
    assert.deepEqual(docLue({ 'docs/dossier/neuve.md': 'x' }), ['src/e2e/dossier.test.ts']);
  });

  test('une page supprimée : le test d’écran qui la lit, par son chemin ou par son dossier vidé', () => {
    assert.deepEqual(docLue({ 'docs/seule.md': null }), ['src/e2e/chemin.test.ts']);
    assert.deepEqual(docLue({ 'docs/dossier/une.md': null }), ['src/e2e/dossier.test.ts']);
  });

  test('une page supprimée : le test hors écran qui la nomme', () => {
    assert.deepEqual(docLue({ 'docs/hors.md': null }), ['src/services/hors.test.ts']);
  });

  test('une page que rien ne lit : aucun test, modifiée', () => {
    assert.deepEqual(docLue({ 'docs/note.md': 'y' }), []);
  });

  test('une page citée dans un titre, un dossier listé pour être copié : pas une lecture', () => {
    assert.deepEqual(docLue({ 'docs/charte.md': 'y' }), []);
  });

  test('un .css de doc supprimé : la commande réussit', () => {
    assert.deepEqual(docLue({ 'docs/maquettes/nav.css': null }), []);
  });
});
