import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, afterEach, before, describe, test } from 'node:test';

// A common file in the socle (AD-temoin-1 and 2): small repositories, the CLI called as the chain calls it.

// The script of the commit under test, not the judge that attestation puts there from origin/main (AD-outillage-1).
const SCRIPT = resolve('scripts', `niveaux-tests-socle-temoins-${process.pid}-${Date.now()}.mjs`);

const ecran = (entete: string) => `${entete}\ntest('t', () => {});\n`;
const page = "import { Dialogue } from '../ui/dialogue';\nimport '../ui/ui.css';\nexport default Dialogue;\n";

const ARBRE: Record<string, string> = {
  'frontend/src/ecrans/fiche.tsx': page,
  'frontend/src/ecrans/carte.tsx': page,
  'frontend/src/ecrans/seul.tsx': "import { Rare } from '../ui/rare';\nexport default Rare;\n",
  'frontend/src/Cadre.tsx': 'export const C = 1;\n',
  'frontend/src/cadre/Ariane.tsx': 'export const A = 1;\n',
  'frontend/src/ui/dialogue.tsx': 'export const Dialogue = 1;\n',
  'frontend/src/ui/rare.tsx': 'export const Rare = 1;\n',
  'frontend/src/ui/ui.css': '.a { color: red; }\n.b { color: blue; }\n',
  'src/e2e/cadre.test.ts': ecran('// ecrans: fiche\n// sujet: cadre'),
  'src/e2e/temoin-fiche.test.ts': ecran('// ecrans: fiche\n// temoin: fiche'),
  'src/e2e/autre-fiche.test.ts': ecran('// ecrans: fiche'),
  'src/e2e/temoin-carte.test.ts': ecran('// ecrans: carte\n// temoin: carte'),
  'src/e2e/autre-carte.test.ts': ecran('// ecrans: carte'),
  'src/e2e/dialogue.test.ts': ecran('// ecrans: carte\n// sujet: ui/dialogue'),
  'src/e2e/temoin-seul.test.ts': ecran('// ecrans: seul\n// temoin: seul'),
};

const e2e = (...noms: string[]) => noms.map((n) => `src/e2e/${n}.test.ts`).sort();
const FICHE = e2e('cadre', 'temoin-fiche', 'autre-fiche');
const CARTE = e2e('temoin-carte', 'autre-carte', 'dialogue');
const TOUS = [...FICHE, ...CARTE, ...e2e('temoin-seul')].sort();

let depots: string[] = [];
before(() => { writeFileSync(SCRIPT, execFileSync('git', ['show', 'HEAD:scripts/niveaux-tests.mjs'], { encoding: 'utf8', maxBuffer: 1 << 26 })); });
after(() => { rmSync(SCRIPT, { force: true }); });
afterEach(() => { depots.forEach((d) => rmSync(d, { recursive: true, force: true })); depots = []; });

/** Commits the tree (`extra` overrides it, null removes), applies `modifs`, commits, and runs the CLI. */
function lancer(niveau: string, modifs: Record<string, string | null>, extra: Record<string, string | null> = {}) {
  const depot = mkdtempSync(join(tmpdir(), 'socle-temoins-'));
  depots.push(depot);
  const git = (...a: string[]) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: depot, encoding: 'utf8' });
  const ecrire = (arbre: Record<string, string | null>) => {
    for (const [f, c] of Object.entries(arbre)) {
      if (c === null) { rmSync(join(depot, f), { force: true }); continue; }
      mkdirSync(dirname(join(depot, f)), { recursive: true });
      writeFileSync(join(depot, f), c);
    }
  };
  git('init', '-q');
  ecrire({ ...ARBRE, ...extra });
  git('add', '-A');
  git('commit', '-qm', 'depart');
  const base = git('rev-parse', 'HEAD').trim();
  ecrire(modifs);
  git('add', '-A');
  git('commit', '-qm', 'change');
  const r = spawnSync(process.execPath, [SCRIPT, '--liste', niveau, base], { cwd: depot, encoding: 'utf8' });
  return { ...r, lignes: r.stdout.split('\n').filter(Boolean) };
}
function ecrans(modifs: Record<string, string | null>, extra: Record<string, string | null> = {}, niveau = 'socle') {
  const r = lancer(niveau, modifs, extra);
  assert.equal(r.status, 0, r.stderr);
  return r.lignes.filter((l) => l.startsWith('src/e2e/'));
}

const CADRE = { 'frontend/src/cadre/Ariane.tsx': 'export const A = 2;\n' };
const DIALOGUE = { 'frontend/src/ui/dialogue.tsx': 'export const Dialogue = 2;\n' };

describe('socle : un fichier commun (AD-temoin-1)', () => {
  test('un fichier du cadre prend les tests « sujet: cadre » et les témoins, pas les autres', () => {
    const attendus = e2e('cadre', 'temoin-fiche', 'temoin-carte', 'temoin-seul');
    assert.deepEqual(ecrans(CADRE), attendus);
    assert.deepEqual(ecrans({ 'frontend/src/Cadre.tsx': 'export const C = 2;\n' }), attendus);
  });

  test('un fichier commun de ui/ prend son sujet et les témoins des seuls écrans qu’il touche', () => {
    assert.deepEqual(ecrans(DIALOGUE), e2e('temoin-fiche', 'temoin-carte', 'dialogue'));
  });

  test('un écran touché sans témoin garde tous ses tests', () => {
    const sans = { 'src/e2e/temoin-carte.test.ts': ecran('// ecrans: carte') };
    assert.deepEqual(ecrans(CADRE, sans), [...e2e('cadre', 'temoin-fiche', 'temoin-seul'), ...CARTE].sort());
  });

  test('le fichier d’une page seule, et celui de ui/ sous 80 %, prennent tous les tests de leurs écrans', () => {
    assert.deepEqual(ecrans({ 'frontend/src/ecrans/carte.tsx': `${page}// x\n` }), CARTE);
    assert.deepEqual(ecrans({ 'frontend/src/ui/rare.tsx': 'export const Rare = 2;\n' }), e2e('temoin-seul'));
  });

  test('un changement de plusieurs fichiers additionne les choix', () => {
    const l = ecrans({ ...CADRE, 'frontend/src/ecrans/carte.tsx': `${page}// x\n` });
    assert.deepEqual(l, [...e2e('cadre', 'temoin-fiche', 'temoin-seul'), ...CARTE].sort());
  });

  test('un fichier du cadre supprimé, une règle d’ui.css déplacée, un chemin inconnu, le harnais : tous les tests', () => {
    assert.deepEqual(ecrans({ 'frontend/src/cadre/Ariane.tsx': null }), TOUS);
    assert.deepEqual(ecrans({ 'frontend/src/ui/ui.css': '.b { color: blue; }\n.a { color: red; }\n' }), TOUS.filter((f) => !f.includes('temoin-seul')));
    assert.deepEqual(ecrans({ 'orphelin.dat': 'x' }), TOUS);
    assert.deepEqual(ecrans({ 'src/e2e/harnais.ts': 'export {};\n' }), TOUS);
  });

  test('un chemin de ui/ qu’aucune règle ne place prend tous les tests d’écran', () => {
    assert.deepEqual(ecrans({ 'frontend/src/ui/orphelin.dat': 'x' }), TOUS);
  });

  test('un fichier de ui/ que seul le cadre importe est commun : les témoins, pas tous les tests', () => {
    const barre = { 'frontend/src/Cadre.tsx': "import './ui/barre';\nexport const C = 1;\n", 'frontend/src/ui/barre.tsx': 'export const B = 1;\n' };
    assert.deepEqual(ecrans({ 'frontend/src/ui/barre.tsx': 'export const B = 2;\n' }, barre), e2e('temoin-fiche', 'temoin-carte', 'temoin-seul'));
  });

  test('un test d’écran modifié est dans le socle', () => {
    const l = ecrans({ ...CADRE, 'src/e2e/autre-fiche.test.ts': ecran('// ecrans: fiche\n// un mot') });
    assert.ok(l.includes('src/e2e/autre-fiche.test.ts'), l.join(','));
  });

  test('les niveaux écrans et fiche gardent tous les tests des écrans touchés', () => {
    for (const niveau of ['ecrans', 'fiche']) assert.deepEqual(ecrans(CADRE, {}, niveau), TOUS);
  });
});

describe('socle : une ligne fausse (AD-temoin-2)', () => {
  const FAUSSES = {
    'témoin hors de « ecrans: »': '// ecrans: fiche\n// temoin: carte',
    'sujet sans fichier': '// ecrans: fiche\n// sujet: ui/absent',
    'sujet inconnu': '// ecrans: fiche\n// sujet: pied',
    'nom vide': '// ecrans: fiche\n// sujet: cadre,',
    'ligne répétée': '// ecrans: fiche\n// temoin: fiche\n// temoin: fiche',
  };
  for (const [cas, entete] of Object.entries(FAUSSES)) {
    test(`${cas} : --liste socle sort en erreur sans liste, --liste ecrans répond`, () => {
      const extra = { 'src/e2e/autre-fiche.test.ts': ecran(entete) };
      const s = lancer('socle', { 'notes.md': 'x' }, extra);
      assert.notEqual(s.status, 0);
      assert.equal(s.stdout, '');
      assert.match(s.stderr, /autre-fiche\.test\.ts/);
      assert.deepEqual(ecrans(CADRE, extra, 'ecrans'), TOUS);
    });
  }
});
