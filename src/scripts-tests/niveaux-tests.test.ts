import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
// @ts-expect-error plain .mjs module shared with the scripts (no declaration file)
import * as niveaux from '../../scripts/niveaux-tests.mjs';

const { choisirFichiers, decouperTests, nomPropre, trouverFichiers, resoudre, declare } = niveaux as {
  choisirFichiers: (f: string[], o?: { local?: boolean }) => string[];
  decouperTests: (a: string[]) => string[];
  nomPropre: (n: string) => string;
  trouverFichiers: (n: string, f: string[], lire: (f: string) => string) => string[];
  resoudre: (a: string[], f: string[], lire: (f: string) => string) => { parFichier: Map<string, Set<string>>; introuvables: string[] };
  declare: (s: string, t: string) => boolean;
};

const FICHIERS = ['src/e2e/a.test.ts', 'src/routes/b.test.ts', 'src/services/c.test.ts', 'src/services/c.ts', 'frontend/src/d.test.ts'];
const SOURCES: Record<string, string> = {
  'src/routes/b.test.ts': "test('liste les fiches', () => {})",
  'src/services/c.test.ts': "describe('x', () => { test('crée une fiche', () => {}) })",
  'src/e2e/a.test.ts': "test('écran', () => {})",
  'frontend/src/d.test.ts': '',
};
const lire = (f: string) => SOURCES[f] ?? '';

describe('niveaux de la suite', () => {
  test('la suite entière garde tous les fichiers de test', () => {
    assert.equal(choisirFichiers(FICHIERS).length, 4);
  });
  test('--local écarte src/e2e/ et les fichiers qui ne sont pas des tests', () => {
    assert.deepEqual(choisirFichiers(FICHIERS, { local: true }), [
      'frontend/src/d.test.ts', 'src/routes/b.test.ts', 'src/services/c.test.ts',
    ]);
  });
});

describe('rejouer-tests', () => {
  test('un nom à espaces reste un seul nom ; plusieurs arguments : un nom chacun, jamais coupé', () => {
    assert.deepEqual(decouperTests(['a b > c d']), ['a b > c d']);
    assert.deepEqual(decouperTests(['a b', 'c|d ', 'a b']), ['a b', 'c|d']);
  });
  test('un seul argument est coupé aux fins de ligne, jamais sur |', () => {
    assert.deepEqual(decouperTests(['a|b\nc\r\n d ']), ['a|b', 'c', 'd']);
  });
  test('le nom propre est le dernier segment de « describe > test »', () => {
    assert.equal(nomPropre('x > crée une fiche'), 'crée une fiche');
    assert.equal(nomPropre('crée une fiche'), 'crée une fiche');
  });
  test('les fichiers sont retrouvés par le nom', () => {
    assert.deepEqual(trouverFichiers('x > crée une fiche', choisirFichiers(FICHIERS), lire), ['src/services/c.test.ts']);
    assert.deepEqual(trouverFichiers('inconnu', choisirFichiers(FICHIERS), lire), []);
  });
  test('un nom qui apparaît ailleurs que comme titre de test ne retrouve pas le fichier', () => {
    const src = (f: string) => (f === 'src/routes/b.test.ts' ? "const x = { section: 'nope' }; test('it\\'s ok', () => {})" : '');
    assert.deepEqual(trouverFichiers('a > nope', ['src/routes/b.test.ts'], src), []);
    assert.deepEqual(trouverFichiers("a > it's ok", ['src/routes/b.test.ts'], src), ['src/routes/b.test.ts']);
  });
  test('un nom introuvable est rendu tel quel', () => {
    const r = resoudre(['liste les fiches', 'nulle part'], choisirFichiers(FICHIERS), lire);
    assert.deepEqual([...r.parFichier.keys()], ['src/routes/b.test.ts']);
    assert.deepEqual(r.introuvables, ['nulle part']);
  });
  test('des noms à espaces passés en arguments séparés : un nom chacun', () => {
    const r = resoudre(['liste les fiches', 'x > crée une fiche'], choisirFichiers(FICHIERS), lire);
    assert.equal(r.parFichier.size, 2);
    assert.deepEqual(r.introuvables, []);
  });
  test('un titre contenant | se retrouve seul comme parmi plusieurs', () => {
    const src = (f: string) => (f === 'src/routes/b.test.ts' ? "test('a | b', () => {}); test('c', () => {})" : '');
    const un = resoudre(['a | b'], ['src/routes/b.test.ts'], src);
    assert.deepEqual(un.introuvables, []);
    assert.deepEqual([...un.parFichier.get('src/routes/b.test.ts')!], ['a | b']);
    const deux = resoudre(['a | b', 'c'], ['src/routes/b.test.ts'], src);
    assert.deepEqual(deux.introuvables, []);
    assert.deepEqual([...deux.parFichier.get('src/routes/b.test.ts')!], ['a | b', 'c']);
  });
  test('un seul argument de noms joints par | est coupé quand la ligne entière ne nomme rien', () => {
    const r = resoudre(['liste les fiches|x > crée une fiche|nulle part'], choisirFichiers(FICHIERS), lire);
    assert.equal(r.parFichier.size, 2);
    assert.deepEqual(r.introuvables, ['nulle part']);
  });
  test('un titre est comparé par sa valeur décodée', () => {
    assert.ok(declare("test('a % \\\\ b', () => {})", 'a % \\ b'));
    assert.ok(declare("it('l\\'un \\u00e9 \\x41 \\u{1F600}\\n', () => {})", "l'un é A \u{1F600}\n"));
    assert.ok(declare('describe.skip("q\\"r")', 'q"r'));
    assert.ok(declare('test(`t\\`u`)', 't`u'));
    assert.ok(!declare('test(`a ${x}`)', 'a ${x}'));
    assert.ok(!declare("test('a\\\\ b')", 'a\\\\ b'));
    assert.ok(!declare("const x = 'nope'", 'nope'));
  });
});
