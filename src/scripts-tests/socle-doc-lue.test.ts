import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, test } from 'node:test';

// Level `socle`, documentation read by tests (AD-doc-lue-1 and 2): small repositories, the CLI called as the chain calls it.

const SCRIPT = resolve('scripts/niveaux-tests.mjs');

const lit = (ligne: string) => `// ecrans: fiche\nimport { readFileSync } from 'node:fs';\n${ligne}`;

const ARBRE: Record<string, string> = {
  'frontend/src/ecrans/fiche.tsx': 'export default {};',
  'src/e2e/chemin.test.ts': lit("test('p', () => { readFileSync('docs/seule.md', 'utf8'); });"),
  'src/e2e/aide.ts': "import { readdirSync } from 'node:fs';\nexport const pages = () => readdirSync('docs/dossier');",
  'src/e2e/dossier.test.ts': "// ecrans: fiche\nimport { pages } from './aide';\ntest('d', () => { pages(); });",
  'src/e2e/titre.test.ts': "// ecrans: fiche\ntest('the values of docs/charte.md', () => {});\ntest(`again docs/charte.md ${1}`, () => {});",
  'src/e2e/copie.test.ts': "// ecrans: fiche\ntest('c', () => { for (const f of ['src', 'docs']) void f; });",
  'src/services/hors.test.ts': "import { readFileSync } from 'node:fs';\ntest('h', () => { readFileSync('docs/hors.md', 'utf8'); });",
  'docs/seule.md': 'x',
  'docs/dossier/une.md': 'x',
  'docs/charte.md': 'x',
  'docs/hors.md': 'x',
  'docs/libre.md': 'x',
  'docs/maquettes/nav.css': 'a{}',
};

let depots: string[] = [];
afterEach(() => { depots.forEach((d) => rmSync(d, { recursive: true, force: true })); depots = []; });

/** Commits the tree, applies `modifs` (null removes the file) and returns the socle list of that change. */
function socle(modifs: Record<string, string | null>): string[] {
  const depot = mkdtempSync(join(tmpdir(), 'socle-doc-'));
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
    assert.deepEqual(socle({ 'docs/seule.md': 'y' }), ['src/e2e/chemin.test.ts']);
  });

  test('un dossier lu par une aide de src/e2e : le test d’écran, page modifiée ou ajoutée', () => {
    assert.deepEqual(socle({ 'docs/dossier/une.md': 'y' }), ['src/e2e/dossier.test.ts']);
    assert.deepEqual(socle({ 'docs/dossier/neuve.md': 'x' }), ['src/e2e/dossier.test.ts']);
  });

  test('une page supprimée : le test d’écran qui la lit, par son chemin ou par son dossier vidé', () => {
    assert.deepEqual(socle({ 'docs/seule.md': null }), ['src/e2e/chemin.test.ts']);
    assert.deepEqual(socle({ 'docs/dossier/une.md': null }), ['src/e2e/dossier.test.ts']);
  });

  test('une page supprimée : le test hors écran qui la nomme', () => {
    assert.deepEqual(socle({ 'docs/hors.md': null }), ['src/services/hors.test.ts']);
  });

  test('une page que rien ne lit : aucun, modifiée ou supprimée', () => {
    assert.deepEqual(socle({ 'docs/libre.md': 'y' }), []);
    assert.deepEqual(socle({ 'docs/libre.md': null }), []);
  });

  test('une page citée dans un titre, un dossier listé pour être copié : pas une lecture', () => {
    assert.deepEqual(socle({ 'docs/charte.md': 'y' }), []);
  });

  test('un .css de doc supprimé : la commande réussit', () => {
    assert.deepEqual(socle({ 'docs/maquettes/nav.css': null }), []);
  });
});
