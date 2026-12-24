// Review of `kanevas-rejeu-fichier-code` (AD-rejeu-1 to 3): bords of the title decoder and of the name
// resolution, and the exit criterion on a scratch repository (`--fichiers`, unknown name, `|` in a title).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
// @ts-expect-error plain .mjs module shared with the scripts (no declaration file)
import * as niveaux from '../../scripts/niveaux-tests.mjs';

const { declare, cheminDeclare, resoudre, decouperTests } = niveaux as {
  declare: (s: string, t: string, o?: { gabarits?: boolean }) => boolean;
  cheminDeclare: (n: string, s: string, o?: { gabarits?: boolean }) => boolean;
  decouperTests: (a: string[]) => string[];
  resoudre: (a: string[], f: string[], lire: (f: string) => string) => { parFichier: Map<string, Set<string>>; introuvables: string[] };
};

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const jetables: string[] = [];
after(() => { for (const d of jetables) rmSync(d, { recursive: true, force: true }); });

describe('rejeu titres : le décodeur compare la valeur', () => {
  test('les formes it/test/describe/suite et .only/.skip/.todo sont lues', () => {
    for (const f of ['it', 'test', 'describe', 'suite', 'test.only', 'it.skip', 'describe.todo']) {
      assert.ok(declare(`${f}('t', () => {})`, 't'), f);
    }
    assert.ok(!declare("xtest('t', () => {})", 't'));
    assert.ok(!declare("other('t')", 't'));
  });
  test('guillemets simples, doubles et gabarit sans ${ : la même valeur', () => {
    assert.ok(declare('test("a \'b\'")', "a 'b'"));
    assert.ok(declare("test('a \\'b\\'')", "a 'b'"));
    assert.ok(declare('test(`a \'b\' "c"`)', 'a \'b\' "c"'));
  });
  test('un antislash double vaut un seul, un antislash simple devant un caractère ordinaire disparaît', () => {
    assert.ok(declare("test('% _ \\\\ x')", '% _ \\ x'));
    assert.ok(!declare("test('% _ \\\\ x')", '% _ \\\\ x'));
    assert.ok(declare("test('a\\qb')", 'aqb'));
    assert.ok(declare("test('a\\%b')", 'a%b'));
  });
  test('\\0, \\t, \\xHH, \\uHHHH, \\u{…} et la continuation de ligne', () => {
    assert.ok(declare("test('a\\0b')", 'a\0b'));
    assert.ok(declare("test('a\\tb')", 'a\tb'));
    assert.ok(declare("test('\\x41\\u0042\\u{43}')", 'ABC'));
    assert.ok(declare("test('ab\\\ncd')", 'abcd'));
    assert.ok(declare("test('ab\\\r\ncd')", 'abcd'));
  });
  test('une séquence mal formée ne se devine pas : le titre n’est pas trouvé', () => {
    assert.ok(!declare("test('\\xZZ')", 'xZZ'));
    assert.ok(!declare("test('\\u12')", 'u12'));
    assert.ok(!declare("test('\\u{110000}')", 'x'));
  });
  test('un gabarit interpolé, une concaténation ou une variable ne sont pas trouvés', () => {
    assert.ok(!declare('test(`a ${x} b`)', 'a  b'));
    assert.ok(!declare("test('a' + 'b')", 'ab'));
    assert.ok(!declare('test(titre)', 'titre'));
  });
  test('l’option gabarits (portes de l’inventaire) lit le texte source du gabarit ; le rejeu, sans elle, ne le trouve pas', () => {
    const src = 'describe(`routes ${hote}`, () => { test(`adresse ${mauvais} refusée`, () => {}) })';
    const nom = 'routes ${hote} > adresse ${mauvais} refusée';
    assert.ok(cheminDeclare(nom, src, { gabarits: true }));
    assert.ok(!cheminDeclare(nom, src));
    assert.ok(!declare(src, 'adresse ${mauvais} refusée'));
    // the option keeps `${…}` only: a door naming another title is still not declared
    assert.ok(!cheminDeclare('routes ${hote} > adresse ${autre} refusée', src, { gabarits: true }));
    assert.ok(!cheminDeclare('routes ${hote} > adresse  refusée', src, { gabarits: true }));
  });
  test('un littéral qui s’arrête avant le titre demandé ne le trouve pas (pas de préfixe, pas de sous-chaîne)', () => {
    assert.ok(!declare("test('abc def')", 'abc'));
    assert.ok(!declare("test('abc')", 'abc def'));
    assert.ok(!declare("test('abc')", ''));
  });
  test('un guillemet non fermé sur la ligne ne dévore pas le test suivant', () => {
    assert.ok(declare("test('ok', () => {}); // it's\ntest('b', () => {})", 'b'));
    assert.ok(declare("test(\"x\\\"y\"); test('z')", 'z'));
  });
  test('un accent grave nu dans un titre entre apostrophes ou guillemets fait partie de sa valeur', () => {
    assert.ok(declare("test('avec `champ`, aucun jeton', () => {})", 'avec `champ`, aucun jeton'));
    assert.ok(declare('test("un seul ` isolé", () => {})', 'un seul ` isolé'));
    assert.ok(declare("test('`au début et à la fin`')", '`au début et à la fin`'));
    assert.ok(declare('test(`échappé \\` ici`)', 'échappé ` ici'));
  });
  test('un deuxième test du fichier est trouvé après un premier dont le titre ne convient pas', () => {
    assert.ok(declare("test('a'); test('b'); test('c\\\\d')", 'c\\d'));
  });
});

describe('rejeu titres : un argument est un nom', () => {
  const src: Record<string, string> = {
    'src/a.test.ts': "test('a | b', () => {}); test('c', () => {}); describe('S', () => { test('x | y', () => {}) })",
  };
  const lire = (f: string) => src[f] ?? '';
  const F = ['src/a.test.ts'];
  test('plusieurs arguments : jamais coupés, même avec | ou des fins de ligne internes', () => {
    assert.deepEqual(decouperTests(['a | b', 'c']), ['a | b', 'c']);
    assert.deepEqual(decouperTests(['  a | b  ', 'a | b']), ['a | b']);
  });
  test('arguments vides ou blancs ignorés', () => {
    assert.deepEqual(decouperTests(['', '  ', 'c']), ['c']);
  });
  test('un seul argument : la ligne entière nomme un test, elle n’est pas coupée sur |', () => {
    const r = resoudre(['a | b'], F, lire);
    assert.deepEqual(r.introuvables, []);
    assert.deepEqual([...r.parFichier.get('src/a.test.ts')!], ['a | b']);
  });
  test('un seul argument : un chemin qualifié contenant | est gardé entier, ses voisines coupées', () => {
    const r = resoudre(['S > x | y\nc'], F, lire);
    assert.deepEqual(r.introuvables, []);
    assert.deepEqual([...r.parFichier.get('src/a.test.ts')!].sort(), ['S > x | y', 'c']);
  });
  test('un seul argument de noms joints : le nom inconnu est le seul introuvable', () => {
    const r = resoudre(['c|nulle part'], F, lire);
    assert.deepEqual(r.introuvables, ['nulle part']);
    assert.deepEqual([...r.parFichier.get('src/a.test.ts')!], ['c']);
  });
  test('plusieurs arguments : un nom inconnu n’est pas rattrapé par un découpage', () => {
    const r = resoudre(['c|nulle part', 'c'], F, lire);
    assert.deepEqual(r.introuvables, ['c|nulle part']);
  });
  test('un nom en double est joué et signalé une fois', () => {
    const r = resoudre(['c', 'c', 'nope', 'nope'], F, lire);
    assert.deepEqual(r.introuvables, ['nope']);
    assert.deepEqual([...r.parFichier.get('src/a.test.ts')!], ['c']);
  });
});

const EN = "import assert from 'node:assert/strict';\nimport { describe, test } from 'node:test';\n";
function depot(fichiers: Record<string, string>): string {
  const d = mkdtempSync(join(tmpdir(), 'rejeu-titres-'));
  jetables.push(d);
  cpSync(join(RACINE, 'scripts'), join(d, 'scripts'), { recursive: true });
  symlinkSync(join(RACINE, 'node_modules'), join(d, 'node_modules'));
  writeFileSync(join(d, 'package.json'), JSON.stringify({ type: 'module' }));
  mkdirSync(join(d, 'frontend/src'), { recursive: true });
  for (const [f, c] of Object.entries(fichiers)) {
    mkdirSync(join(d, f, '..'), { recursive: true });
    writeFileSync(join(d, f), c);
  }
  return d;
}
const lance = (d: string, ...a: string[]) => {
  const env = { ...process.env, NODE_OPTIONS: '' };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, ['scripts/rejouer-tests.mjs', ...a], { cwd: d, encoding: 'utf8', env });
};

describe('rejeu titres : sur un dépôt jetable', () => {
  const fichier = `${EN}test('a | b', () => {});\ntest('titre \\\\ avec \\'guillemet\\' % _', () => {});\ntest('c', () => {});\n`;
  test('--fichiers : un titre à | passé seul puis parmi plusieurs, une ligne chacun, sortie 0', () => {
    const d = depot({ 'src/p.test.ts': fichier });
    const seul = lance(d, '--fichiers', 'a | b');
    assert.equal(seul.status, 0, seul.stderr);
    assert.equal(seul.stdout, 'a | b\tsrc/p.test.ts\n');
    const deux = lance(d, '--fichiers', 'a | b', 'c');
    assert.equal(deux.status, 0, deux.stderr);
    assert.equal(deux.stdout, 'a | b\tsrc/p.test.ts\nc\tsrc/p.test.ts\n');
  });
  test('--fichiers : un titre à antislash et guillemet est retrouvé par sa valeur', () => {
    const r = lance(depot({ 'src/p.test.ts': fichier }), '--fichiers', "titre \\ avec 'guillemet' % _");
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, "titre \\ avec 'guillemet' % _\tsrc/p.test.ts\n");
  });
  test('--fichiers : un titre à accent grave entre apostrophes est retrouvé, sortie 0', () => {
    const r = lance(depot({ 'src/g.test.ts': `${EN}test('saisie invalide → 400 avec \`champ\`, aucun jeton créé', () => {});\n` }), '--fichiers', 'saisie invalide → 400 avec `champ`, aucun jeton créé');
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, 'saisie invalide → 400 avec `champ`, aucun jeton créé\tsrc/g.test.ts\n');
  });
  test('--fichiers : le titre écrit tel que la source le porte (deux antislash) n’est pas la valeur', () => {
    const r = lance(depot({ 'src/p.test.ts': fichier }), '--fichiers', "titre \\\\ avec 'guillemet' % _");
    assert.equal(r.status, 1);
  });
  test('--fichiers : un nom inconnu sort 1, nommé sur stderr, les noms trouvés restent imprimés', () => {
    const r = lance(depot({ 'src/p.test.ts': fichier }), '--fichiers', 'c', 'inconnu', 'a | b');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Test not found in any file: inconnu\b/);
    assert.deepEqual(r.stdout.split('\n').filter(Boolean).sort(), ['a | b\tsrc/p.test.ts', 'c\tsrc/p.test.ts']);
  });
  test('--fichiers : un gabarit interpolé nommé par son texte source reste introuvable, sortie 1', () => {
    const d = depot({ 'src/p.test.ts': `${EN}for (const hote of ['a']) test(\`adresse \${hote} acceptée\`, () => {});\n` });
    const r = lance(d, '--fichiers', 'adresse ${hote} acceptée');
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /Test not found in any file: adresse \$\{hote\} acceptée/);
  });
  test('sans --fichiers, un nom inconnu parmi des noms trouvés ne joue rien et sort non nul', () => {
    const d = depot({ 'src/p.test.ts': `${EN}test('c', () => { console.log('EXECUTE:c'); });` });
    const r = lance(d, 'c', 'inconnu');
    assert.notEqual(r.status, 0);
    assert.doesNotMatch(r.stdout, /EXECUTE:c/);
  });
  test('le titre à | se rejoue : le fichier entier, voisins compris', () => {
    const d = depot({ 'src/p.test.ts': `${EN}test('a | b', () => { console.log('EXECUTE:ab'); });\ntest('voisin', () => { console.log('EXECUTE:voisin'); });` });
    const r = lance(d, 'a | b');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /EXECUTE:ab/);
    assert.match(r.stdout, /EXECUTE:voisin/);
  });
});
