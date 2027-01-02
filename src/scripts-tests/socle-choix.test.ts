import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, test } from 'node:test';

// Level `socle` of scripts/niveaux-tests.mjs (AD-socle-1 to 6): small repositories in a temporary folder, the CLI called as the chain calls it.

const SCRIPT = resolve('scripts/niveaux-tests.mjs');

const ARBRE: Record<string, string> = {
  'src/services/a.ts': 'export const a = 1;',
  'src/services/b.ts': 'export const b = 1;',
  'src/services/c.ts': "import { a } from './a';\nexport const c = a;",
  'src/services/types.ts': 'export type T = number;',
  'src/services/a.test.ts': "import { a } from './a';\ntest('a', () => { void a; });",
  'src/services/b.test.ts': "import { b } from './b';\ntest('b', () => { void b; });",
  'src/services/c.test.ts': "import { c } from './c';\ntest('c', () => { void c; });",
  'src/services/type-seul.test.ts': "import type { T } from './types';\nconst x: T = 1;\ntest('t', () => { void x; });",
  'src/services/lit.test.ts': "import { readFileSync } from 'node:fs';\ntest('l', () => { readFileSync('scripts/x.mjs', 'utf8'); });",
  'src/services/doc.test.ts': "import { readFileSync } from 'node:fs';\ntest('doc', () => { readFileSync('docs/lu/index.md', 'utf8'); });",
  'src/services/wasm.test.ts': "import { chargerModule } from './wasm';\ntest('w', () => { void chargerModule; });",
  'src/services/wasm.ts': "export const chargerModule = (n: string) => n;\nvoid chargerModule('exemple');",
  'frontend/src/ecrans/fiche.tsx': 'export default {};',
  'frontend/src/ecrans/ailleurs.tsx': 'export default {};',
  'frontend/src/Cadre.tsx': 'export const C = 1;',
  'src/e2e/harnais.ts': 'export {};',
  'src/e2e/fiche.test.ts': "// ecrans: fiche\ntest('f', () => {});",
  'src/e2e/autre.test.ts': "// ecrans: ailleurs\ntest('o', () => {});",
  'scripts/x.mjs': 'export {};',
  'docs/note.md': 'x',
  'docs/lu/index.md': 'x',
  'rust/Cargo.toml': '[workspace]',
  'rust/modules/exemple/src/lib.rs': '// x',
  'rust/modules/seul/src/lib.rs': '// x',
  'package.json': '{"name":"x","scripts":{"build":"tsc"}}',
  'package-lock.json': '{}',
  'tsconfig.json': '{}',
  'README.md': 'x',
};

const DYN = { 'src/services/dyn.test.ts': "import { readFileSync } from 'node:fs';\nconst f = process.env.F ?? '';\ntest('d', () => { readFileSync(f, 'utf8'); });" };

const BUILD = { 'src/services/construit.test.ts': "import { spawnSync } from 'node:child_process';\ntest('k', () => { spawnSync('npm', ['run', 'build']); });" };

const TOUS_HORS_ECRAN = Object.keys(ARBRE).filter((f) => f.endsWith('.test.ts') && !f.startsWith('src/e2e/')).sort();
const TOUS_ECRANS = ['src/e2e/autre.test.ts', 'src/e2e/fiche.test.ts'];

let depots: string[] = [];
afterEach(() => { depots.forEach((d) => rmSync(d, { recursive: true, force: true })); depots = []; });

function neuf(extra: Record<string, string> = {}) {
  const depot = mkdtempSync(join(tmpdir(), 'socle-'));
  depots.push(depot);
  const git = (...a: string[]) => execFileSync('git', a, { cwd: depot, encoding: 'utf8' });
  const ecrire = (f: string, c: string) => { mkdirSync(dirname(join(depot, f)), { recursive: true }); writeFileSync(join(depot, f), c); };
  git('init', '-q');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  for (const [f, c] of Object.entries({ ...ARBRE, ...extra })) ecrire(f, c);
  git('add', '-A');
  git('commit', '-qm', 'depart');
  return { depot, git, ecrire };
}

/** Applies `modifs` (a null content removes the file), commits, and runs the CLI against the starting commit. */
function lancer(niveau: string, modifs: Record<string, string | null>, extra: Record<string, string> = {}) {
  const { depot, git, ecrire } = neuf(extra);
  const base = git('rev-parse', 'HEAD').trim();
  for (const [f, c] of Object.entries(modifs)) {
    if (c === null) git('rm', '-q', f);
    else ecrire(f, c);
  }
  git('add', '-A');
  git('commit', '-qm', 'change');
  const r = spawnSync(process.execPath, [SCRIPT, '--liste', niveau, base], { cwd: depot, encoding: 'utf8' });
  return { ...r, lignes: r.stdout.split('\n').filter(Boolean) };
}
function socle(modifs: Record<string, string | null>, extra: Record<string, string> = {}): string[] {
  const r = lancer('socle', modifs, extra);
  assert.equal(r.status, 0, r.stderr);
  return r.lignes;
}

describe('socle : le choix', () => {
  test('un seul module touché : les tests qui l’atteignent, pas toute la suite', () => {
    assert.deepEqual(socle({ 'src/services/a.ts': 'export const a = 2;' }), ['src/services/a.test.ts', 'src/services/c.test.ts']);
    assert.deepEqual(socle({ 'src/services/b.ts': 'export const b = 2;' }), ['src/services/b.test.ts']);
  });

  test('un fichier de test modifié est lui-même dans le socle', () => {
    assert.deepEqual(socle({ 'src/services/b.test.ts': "import { b } from './b';\ntest('b2', () => { void b; });" }), ['src/services/b.test.ts']);
  });

  test('un fichier de harnais ou un chemin que rien ne place : tous les tests d’écran', () => {
    for (const f of ['src/e2e/harnais.ts', 'frontend/src/Cadre.tsx']) {
      const l = socle({ [f]: '// changé\nexport const z = 1;' });
      for (const e of TOUS_ECRANS) assert.ok(l.includes(e), `${f} → ${e}`);
    }
    const l = socle({ 'orphelin.dat': 'x' });
    for (const e of TOUS_ECRANS) assert.ok(l.includes(e), `orphelin → ${e}`);
  });

  test('un chemin de documentation que rien ne lit : aucun test', () => {
    assert.deepEqual(socle({ 'docs/note.md': 'y' }), []);
    assert.deepEqual(socle({ 'README.md': 'y' }), []);
    assert.deepEqual(socle({ '.agent/status.md': 'y' }), []);
    assert.deepEqual(socle({ '.github/workflows/x.yml': 'y' }), []);
  });

  test('un test qui lit un fichier par chemin littéral est rendu quand ce fichier change', () => {
    assert.deepEqual(socle({ 'scripts/x.mjs': 'export const x = 1;' }), ['src/services/lit.test.ts']);
    // un dossier nommé par un littéral vaut tous les fichiers dessous, et la doc lue n’est plus « que rien ne lit »
    assert.deepEqual(socle({ 'docs/lu/index.md': 'y' }), ['src/services/doc.test.ts']);
  });

  test('une lecture au chemin non littéral : le test pour un changement hors documentation, pas pour la documentation', () => {
    assert.ok(socle({ 'src/services/b.ts': 'export const b = 2;' }, DYN).includes('src/services/dyn.test.ts'));
    assert.ok(socle({ 'frontend/src/Cadre.tsx': 'export const C = 2;' }, DYN).includes('src/services/dyn.test.ts'));
    assert.ok(!socle({ 'docs/note.md': 'y' }, DYN).includes('src/services/dyn.test.ts'));
    assert.ok(!socle({ 'README.md': 'y' }, DYN).includes('src/services/dyn.test.ts'));
  });

  test('la sortie : triée, sans doublon, que des *.test.ts des dossiers de sources', () => {
    for (const modifs of [{ 'package-lock.json': '{"a":1}' }, { 'src/e2e/harnais.ts': 'export const h = 1;' }, { 'src/services/a.ts': 'export const a = 3;' }]) {
      const l = socle(modifs);
      assert.ok(l.length > 0);
      assert.deepEqual(l, [...new Set(l)].sort());
      for (const f of l) assert.match(f, /^(src|frontend\/src)\/.+\.test\.ts$/, f);
    }
  });

  test('une base qui n’est pas un commit : sortie non nulle, rien sur la sortie standard', () => {
    const { depot } = neuf();
    for (const base of ['0000000000000000000000000000000000000000', 'pas-une-reference']) {
      const r = spawnSync(process.execPath, [SCRIPT, '--liste', 'socle', base], { cwd: depot, encoding: 'utf8' });
      assert.notEqual(r.status, 0);
      assert.equal(r.stdout, '');
    }
  });

  test('un écran que --liste ecrans choisit est toujours dans --liste socle', () => {
    for (const modifs of [
      { 'src/e2e/harnais.ts': 'export const h = 1;' },
      { 'frontend/src/ecrans/fiche.tsx': 'export default { a: 1 };' },
      { 'src/services/a.ts': 'export const a = 2;' },
      { 'src/e2e/fiche.test.ts': "// ecrans: fiche\ntest('f2', () => {});" },
      { 'package-lock.json': '{"a":1}' },
      { 'docs/note.md': 'y' },
    ]) {
      const e = lancer('ecrans', modifs);
      const s = lancer('socle', modifs);
      assert.equal(e.status, 0, e.stderr);
      assert.equal(s.status, 0, s.stderr);
      for (const f of e.lignes.filter((l) => l.startsWith('src/e2e/'))) assert.ok(s.lignes.includes(f), `${f} pour ${Object.keys(modifs)}`);
      // AD-socle-2: pas d’écran de plus non plus
      assert.deepEqual(s.lignes.filter((l) => l.startsWith('src/e2e/')), e.lignes.filter((l) => l.startsWith('src/e2e/')));
    }
  });
});

describe('socle : ce qui prépare, le build, les types, les suppressions, Rust', () => {
  test('package-lock.json, package.json (hors clés sûres), tsconfig*.json : tous les tests', () => {
    const tous = [...TOUS_HORS_ECRAN, ...TOUS_ECRANS].sort();
    assert.deepEqual(socle({ 'package-lock.json': '{"a":1}' }), tous);
    assert.deepEqual(socle({ 'package.json': '{"name":"x","scripts":{"build":"tsc"},"dependencies":{"z":"1"}}' }), tous);
    assert.deepEqual(socle({ 'tsconfig.json': '{"a":1}' }), tous);
    assert.deepEqual(socle({ 'tsconfig.build.json': '{}' }), tous);
  });

  test('package.json : une clé sans effet sur l’exécution ne rend rien de plus que le doute', () => {
    const l = socle({ 'package.json': '{"name":"y","scripts":{"build":"tsc"}}' });
    assert.ok(l.length < TOUS_HORS_ECRAN.length + TOUS_ECRANS.length);
  });

  test('un test qui lance le build : son fichier est rendu quand ce que le build lit change, pas pour une doc', () => {
    for (const f of ['src/services/b.ts', 'frontend/src/ecrans/fiche.tsx', 'rust/modules/seul/src/lib.rs', 'package.json']) {
      const l = socle({ [f]: f.endsWith('json') ? '{"name":"x","scripts":{"build":"tsc"},"dependencies":{"z":"1"}}' : '// changé\nexport const z = 1;' }, BUILD);
      assert.ok(l.includes('src/services/construit.test.ts'), f);
    }
    assert.ok(!socle({ 'docs/note.md': 'y' }, BUILD).includes('src/services/construit.test.ts'));
    assert.ok(!socle({ 'scripts/x.mjs': 'export const q = 1;' }, BUILD).includes('src/services/construit.test.ts'));
  });

  test('un import de type seul n’est pas une arête', () => {
    const l = socle({ 'src/services/types.ts': 'export type T = string;' });
    assert.ok(!l.includes('src/services/type-seul.test.ts'), l.join(','));
    assert.deepEqual(l, []);
  });

  test('un fichier supprimé hors documentation : tous les tests hors écran ; un test supprimé ou une doc supprimée : aucun', () => {
    const l = socle({ 'src/services/b.ts': null });
    for (const f of TOUS_HORS_ECRAN) assert.ok(l.includes(f), f);
    assert.deepEqual(socle({ 'src/services/b.test.ts': null }), []);
    assert.deepEqual(socle({ 'docs/note.md': null }), []);
  });

  test('un fichier supprimé hors documentation : aussi les tests d’écran (AD-socle-6, « tous les tests »)', () => {
    const l = socle({ 'src/services/b.ts': null });
    for (const f of TOUS_ECRANS) assert.ok(l.includes(f), f);
  });

  const renommer = () => {
    const { depot, git } = neuf();
    const base = git('rev-parse', 'HEAD').trim();
    git('mv', 'src/services/b.ts', 'src/services/b2.ts');
    git('commit', '-qam', 'renomme');
    assert.match(git('diff', '--name-status', base, 'HEAD'), /^R/m, 'git voit bien un renommage sans --no-renames');
    const s = spawnSync(process.execPath, [SCRIPT, '--liste', 'socle', base], { cwd: depot, encoding: 'utf8' });
    assert.equal(s.status, 0, s.stderr);
    return s.stdout.split('\n').filter(Boolean);
  };

  test('un renommage hors documentation se lit comme une suppression : tous les tests hors écran', () => {
    const l = renommer();
    for (const f of TOUS_HORS_ECRAN) assert.ok(l.includes(f), f);
  });

  test('un renommage hors documentation : aussi les tests d’écran', () => {
    const l = renommer();
    for (const f of TOUS_ECRANS) assert.ok(l.includes(f), f);
  });

  test('rust/modules/<m>/ : les tests dont l’atteinte tient wasm:<m>', () => {
    const l = socle({ 'rust/modules/exemple/src/lib.rs': '// changé' });
    assert.ok(l.includes('src/services/wasm.test.ts'), l.join(','));
    assert.ok(!l.includes('src/services/a.test.ts'));
    assert.ok(!l.includes('src/services/lit.test.ts'));
  });

  test('un fichier Rust qu’aucun test n’atteint : aucun test', () => {
    assert.deepEqual(socle({ 'rust/modules/seul/src/lib.rs': '// changé' }), []);
  });

  test('rust/Cargo.toml : les tests qui tiennent un wasm: quelconque', () => {
    const l = socle({ 'rust/Cargo.toml': '[workspace]\n# changé' });
    assert.ok(l.includes('src/services/wasm.test.ts'), l.join(','));
    assert.ok(!l.includes('src/services/a.test.ts'));
  });

  test('.env.example : aucun test, sauf ceux qui le nomment ou dont la lecture est en doute', () => {
    const env = { '.env.example': '#PORT=3002\n' };
    assert.deepEqual(socle(env), []);
    const LIT = {
      'src/services/env.test.ts': "import { readFileSync } from 'node:fs';\ntest('e', () => { readFileSync('.env.example', 'utf8'); });",
      'src/e2e/env.test.ts': "// ecrans: fiche\nimport { readFileSync } from 'node:fs';\ntest('e', () => { readFileSync('.env.example', 'utf8'); });",
      '.env.example': '#PORT=3001\n',
    };
    assert.deepEqual(socle(env, { ...LIT, ...DYN }), ['src/e2e/env.test.ts', 'src/services/dyn.test.ts', 'src/services/env.test.ts']);
  });

  test('.sdlc.yaml : les tests qui le lisent, hors écran et d’écran, et aucun autre', () => {
    const LIT = {
      'src/services/declare.test.ts': "import { readFileSync } from 'node:fs';\ntest('s', () => { readFileSync('.sdlc.yaml', 'utf8'); });",
      'src/e2e/declare.test.ts': "// ecrans: fiche\nimport { readFileSync } from 'node:fs';\ntest('s', () => { readFileSync('.sdlc.yaml', 'utf8'); });",
      '.sdlc.yaml': 'tests:\n',
    };
    assert.deepEqual(socle({ '.sdlc.yaml': 'tests: {}\n' }, LIT), ['src/e2e/declare.test.ts', 'src/services/declare.test.ts']);
  });

  test('garde-fou : un fichier voisin (.env, config/.sdlc.yaml) reste un chemin inconnu, tous les tests', () => {
    const tous = [...TOUS_HORS_ECRAN, ...TOUS_ECRANS].sort();
    assert.deepEqual(socle({ '.env': 'A=1\n' }), tous);
    assert.deepEqual(socle({ 'config/.sdlc.yaml': 'a: 1\n' }), tous);
  });

  test('un .nvmrc : tous les tests', () => {
    const tous = [...TOUS_HORS_ECRAN, ...TOUS_ECRANS].sort();
    assert.deepEqual(socle({ '.nvmrc': '20' }), tous);
  });
});

// Documentation read by tests (AD-doc-lue-1 and 2): pages and readers added to the tree.
const ecranLit = (ligne: string) => `// ecrans: fiche\nimport { readFileSync } from 'node:fs';\n${ligne}`;

const DOC_LUE: Record<string, string> = {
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

describe('socle : la doc lue', () => {
  const docLue = (modifs: Record<string, string | null>) => socle(modifs, DOC_LUE);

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
