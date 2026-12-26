import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, resolve } from 'node:path';
import { after, before, describe, test } from 'node:test';
import ts from 'typescript';

// Feature kanevas-tests-serveur-sous-systeme, from its need: « the socle of a change replays only what it reaches; a server test
// file alone chooses only itself; no test is replayed at every change for lack of a readable reach, except those named with their
// reason; server tests no longer mount the whole application or the whole stub world ».
// The door is the declared command (`tests.socle_liste`), played on a clone of the commit under test.

const CHOIX = 'scripts/niveaux-tests.mjs';
const PAGE = 'docs/systemes/harnais/portee.md';

let depot: string;
let nommes: Map<string, string>;
let suivis: Set<string>;

const git = (...a: string[]): string => execFileSync('git', a, { cwd: depot, encoding: 'utf8', maxBuffer: 1 << 26 });

before(() => {
  depot = mkdtempSync(join(tmpdir(), 'socle-sous-systeme-'));
  execFileSync('git', ['clone', '--quiet', '--shared', resolve('.'), depot]);
  git('config', 'user.name', 'test');
  git('config', 'user.email', 'test@exemple.test');
  git('config', 'commit.gpgsign', 'false');
  symlinkSync(resolve('node_modules'), join(depot, 'node_modules'));
  suivis = new Set(git('ls-files').split('\n').filter(Boolean));
  const [, table = ''] = readFileSync(join(depot, PAGE), 'utf8').split('\n## Played for every change\n');
  nommes = new Map([...table.split('\n## ')[0].matchAll(/^\| `([^`]+)` \|(.*)\|$/gm)].map((m) => [m[1], m[2].trim()]));
});
after(() => { rmSync(depot, { recursive: true, force: true }); });

/** Commits one change (a line appended, or a new file) and returns what `--liste socle` chooses for that commit alone. */
function socleDe(fichier: string, ajout: string): string[] {
  const chemin = join(depot, fichier);
  mkdirSync(dirname(chemin), { recursive: true });
  if (existsSync(chemin)) appendFileSync(chemin, ajout);
  else writeFileSync(chemin, ajout);
  git('add', '--', fichier);
  git('commit', '--quiet', '-m', `probe ${fichier}`);
  const sortie = execFileSync('node', [CHOIX, '--liste', 'socle', 'HEAD~1'], { cwd: depot, encoding: 'utf8', maxBuffer: 1 << 26 });
  git('reset', '--quiet', '--hard', 'HEAD~1');
  return sortie.split('\n').filter(Boolean);
}

const sansNom = (choisis: string[]): string[] => choisis.filter((f) => !nommes.get(f));

/** Server tests: `src/`, the screen tests of `src/e2e/` excepted. */
const testsServeur = (): string[] => [...suivis].filter((f) => f.startsWith('src/') && !f.startsWith('src/e2e/') && f.endsWith('.test.ts'));

/** The repository files a source loads at run time: value imports, re-exports and `import()` of a relative literal. */
function charges(fichier: string): string[] {
  const source = ts.createSourceFile(fichier, readFileSync(join(depot, fichier), 'utf8'), ts.ScriptTarget.Latest, true);
  const specs: string[] = [];
  const lire = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) && !n.importClause?.isTypeOnly && ts.isStringLiteral(n.moduleSpecifier)) specs.push(n.moduleSpecifier.text);
    if (ts.isExportDeclaration(n) && !n.isTypeOnly && n.moduleSpecifier && ts.isStringLiteral(n.moduleSpecifier)) specs.push(n.moduleSpecifier.text);
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteralLike(n.arguments[0])) specs.push(n.arguments[0].text);
    ts.forEachChild(n, lire);
  };
  lire(source);
  return specs
    .filter((s) => s.startsWith('.'))
    .map((s) => posix.join(posix.dirname(fichier), s))
    .map((b) => [b, b.replace(/\.js$/, '.ts'), `${b}.ts`, `${b}/index.ts`].find((c) => suivis.has(c)))
    .filter((c): c is string => c !== undefined);
}

describe('socle: a server test file alone', () => {
  // The need's own example: it chose 600 files before the feature.
  test('a new server test file chooses itself, and otherwise only tests named with their reason', () => {
    const nouveau = 'src/outils/swn/personnages/des.test.ts';
    const choisis = socleDe(nouveau, "import { test } from 'node:test';\ntest('probe', () => {});\n");
    assert.ok(choisis.includes(nouveau), 'the new test file is in its own socle');
    assert.deepEqual(sansNom(choisis.filter((f) => f !== nouveau)), []);
  });

  for (const fichier of ['src/routes/cartes-lot-cartes.test.ts', 'src/services/swn/galaxies.test.ts']) {
    test(`a change of ${fichier} chooses it, and otherwise only tests named with their reason`, () => {
      const choisis = socleDe(fichier, '\n// probe\n');
      assert.ok(choisis.includes(fichier));
      assert.deepEqual(sansNom(choisis.filter((f) => f !== fichier)), []);
    });
  }
});

describe('socle: a change replays what it reaches', () => {
  test('no test is replayed for lack of a readable reach: a script no subsystem uses chooses only named tests', () => {
    // A board-drawing script, run by hand: a test whose reach cannot be read would be chosen here.
    assert.deepEqual(sansNom(socleDe('scripts/planche-cometes.mjs', '\n// probe\n')), []);
  });

  test('a change of the galaxy service chooses its tests and not those of unrelated subsystems', () => {
    const choisis = socleDe('src/services/swn/galaxies.ts', '\n// probe\n');
    assert.ok(choisis.includes('src/services/swn/galaxies.test.ts'));
    const etrangers = ['src/routes/auth.test.ts', 'src/routes/recherche-liste.test.ts', 'src/routes/sons-table-lecture-revue.test.ts', 'src/services/relations.test.ts'];
    assert.deepEqual(etrangers.filter((f) => !suivis.has(f)), [], 'the unrelated tests still exist');
    assert.deepEqual(etrangers.filter((f) => choisis.includes(f)), []);
  });
});

describe('server tests mount their subsystem only', () => {
  for (const entier of ['src/app.ts', 'src/bouchon/depart.ts']) {
    test(`a server test that loads ${entier}, directly or through a helper, is named with its reason`, () => {
      assert.ok(suivis.has(entier));
      const vus = new Map<string, string[]>();
      const atteint = (depuis: string): boolean => {
        const faits = new Set([depuis]);
        const pile = [depuis];
        while (pile.length) {
          const f = pile.pop()!;
          if (f === entier) return true;
          if (!vus.has(f)) vus.set(f, charges(f));
          for (const v of vus.get(f)!) if (!faits.has(v)) { faits.add(v); pile.push(v); }
        }
        return false;
      };
      assert.deepEqual(sansNom(testsServeur().filter(atteint)), []);
    });
  }
});
