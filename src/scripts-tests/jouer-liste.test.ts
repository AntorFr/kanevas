// `tests-attestes --jouer <liste>` (AD-socle-7 et 8), écrit depuis le critère de la tâche :
// une liste de fichiers jouée seule, une liste vide sans test, tout refus par la sortie 2 avant toute commande.
// Les vrais scripts tournent sur un dépôt de poche jetable ; les étapes npm sont factices et laissent une trace.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const jetables: string[] = [];
after(() => { for (const d of jetables) rmSync(d, { recursive: true, force: true }); });

const trace = (nom: string, code = 0) => `node -e "require('fs').appendFileSync('etapes.log','${nom}\\n');process.exit(${code})"`;

function poche(fichiers: Record<string, string>, scripts: Record<string, string> = {}): string {
  const d = mkdtempSync(join(tmpdir(), 'jouer-liste-'));
  jetables.push(d);
  cpSync(join(RACINE, 'scripts'), join(d, 'scripts'), { recursive: true });
  symlinkSync(join(RACINE, 'node_modules'), join(d, 'node_modules'));
  mkdirSync(join(d, 'rust/pkg'), { recursive: true });
  mkdirSync(join(d, 'frontend/src'), { recursive: true });
  writeFileSync(join(d, 'package.json'), JSON.stringify({
    type: 'module',
    scripts: { 'build:wasm': trace('build:wasm'), typecheck: trace('typecheck'), build: trace('build'), ...scripts },
  }));
  for (const [f, contenu] of Object.entries(fichiers)) {
    mkdirSync(join(d, f, '..'), { recursive: true });
    writeFileSync(join(d, f), contenu);
  }
  return d;
}
const joue = (d: string, args: string[]) => {
  const env = { ...process.env, NODE_OPTIONS: '' };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, ['scripts/tests-attestes.mjs', ...args], { cwd: d, encoding: 'utf8', env });
};
const etapes = (d: string): string[] => (existsSync(join(d, 'etapes.log')) ? readFileSync(join(d, 'etapes.log'), 'utf8').split('\n').filter(Boolean) : []);
const liste = (d: string, lignes: string, nom = 'liste.txt'): string => { writeFileSync(join(d, nom), lignes); return nom; };

const en_tete = "import assert from 'node:assert/strict';\nimport { test } from 'node:test';\n";
const unTest = (titre: string, ok = true) => `${en_tete}test('${titre}', () => { ${ok ? '' : "assert.fail('rouge');"} });\n`;
const base = {
  'src/a.test.ts': unTest('titre de a'),
  'src/sous/b.test.ts': unTest('titre de b'),
  'src/c.test.ts': unTest('titre de c'),
  'frontend/src/f.test.ts': unTest('titre de f'),
};

describe('--jouer : une liste de fichiers', () => {
  test('le rapport ne nomme que les tests des fichiers listés, la sortie est 0', () => {
    const d = poche(base);
    const r = joue(d, ['--jouer', liste(d, 'src/a.test.ts\nsrc/sous/b.test.ts\n')]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const tap = readFileSync(join(d, 'resultats.tap'), 'utf8');
    assert.match(tap, /ok \d+ - titre de a/);
    assert.match(tap, /ok \d+ - titre de b/);
    assert.ok(!tap.includes('titre de c'), tap);
    assert.ok(!tap.includes('titre de f'), tap);
  });

  test('un fichier de frontend/src se joue aussi', () => {
    const d = poche(base);
    const r = joue(d, ['--jouer', liste(d, 'frontend/src/f.test.ts\n')]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const tap = readFileSync(join(d, 'resultats.tap'), 'utf8');
    assert.match(tap, /ok \d+ - titre de f/);
    assert.ok(!tap.includes('titre de a'), tap);
  });

  test('un des deux fichiers rouge : sortie non nulle et le rouge est dans le rapport', () => {
    const d = poche({ ...base, 'src/sous/b.test.ts': unTest('titre de b', false) });
    const r = joue(d, ['--jouer', liste(d, 'src/a.test.ts\nsrc/sous/b.test.ts\n')]);
    assert.notEqual(r.status, 0);
    const tap = readFileSync(join(d, 'resultats.tap'), 'utf8');
    assert.match(tap, /not ok \d+ - titre de b/);
    assert.ok(!tap.includes('titre de c'), tap);
  });

  test('les étapes sont build:wasm, typecheck puis build, avant les tests', () => {
    const d = poche(base);
    const r = joue(d, ['--jouer', liste(d, 'src/a.test.ts\n')]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(etapes(d), ['build:wasm', 'typecheck', 'build']);
  });

  test('un typecheck rouge arrête avant tout test, même avec une liste', () => {
    const d = poche(base, { typecheck: trace('typecheck', 3) });
    const r = joue(d, ['--jouer', liste(d, 'src/a.test.ts\n')]);
    assert.notEqual(r.status, 0);
    assert.ok(!/titre de a/.test(r.stdout), r.stdout);
  });

  test('lignes vides et doublons ignorés : un fichier listé deux fois ne se joue qu’une fois', () => {
    const d = poche(base);
    const r = joue(d, ['--jouer', liste(d, '\nsrc/a.test.ts\n\n  \nsrc/a.test.ts\n')]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const tap = readFileSync(join(d, 'resultats.tap'), 'utf8');
    assert.equal((tap.match(/ - titre de a/g) ?? []).length, 1, tap);
  });
});

describe('--jouer : une liste vide (AD-socle-8)', () => {
  for (const [nom, contenu] of [['fichier vide', ''], ['lignes vides seules', '\n\n  \n']] as const) {
    test(`${nom} : 1..0, sortie 0, build:wasm et typecheck sans build`, () => {
      const d = poche(base);
      const r = joue(d, ['--jouer', liste(d, contenu)]);
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.deepEqual(etapes(d), ['build:wasm', 'typecheck']);
      const tap = readFileSync(join(d, 'resultats.tap'), 'utf8');
      assert.match(tap, /^TAP version 13\n1\.\.0\n$/);
    });
  }

  test('un typecheck rouge reste non nul, et 1..0 n’est pas écrit comme un vert', () => {
    const d = poche(base, { typecheck: trace('typecheck', 3) });
    const r = joue(d, ['--jouer', liste(d, '')]);
    assert.notEqual(r.status, 0);
    assert.ok(!existsSync(join(d, 'resultats.tap')), 'un TAP 1..0 a été écrit malgré le typecheck rouge');
  });

  test('un build:wasm rouge reste non nul', () => {
    const d = poche(base, { 'build:wasm': trace('build:wasm', 4) });
    const r = joue(d, ['--jouer', liste(d, '')]);
    assert.notEqual(r.status, 0);
  });

  test('un build rouge ne compte pas pour une liste vide (il n’est pas lancé)', () => {
    const d = poche(base, { build: trace('build', 7) });
    const r = joue(d, ['--jouer', liste(d, '')]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });
});

describe('--jouer : les refus sortent 2 avant toute commande', () => {
  const refus: Array<[string, string | null]> = [
    ['un fichier inconnu', 'src/n-existe-pas.test.ts\n'],
    ['un chemin absolu', '/etc/passwd\n'],
    ['un chemin absolu vers un vrai test', '__ABS__\n'],
    ['un chemin avec .. qui remonte hors des sources', 'src/../../hors.test.ts\n'],
    ['un chemin qui sort du dépôt', '../hors.test.ts\n'],
    ['un *.test.ts hors des dossiers de sources', 'scripts/hors.test.ts\n'],
    ['un fichier des sources qui n’est pas un *.test.ts', 'src/lisez-moi.md\n'],
    ['un dossier nommé *.test.ts', 'src/dossier.test.ts\n'],
    ['une bonne ligne suivie d’une mauvaise', 'src/a.test.ts\nsrc/inconnu.test.ts\n'],
    ['une liste illisible', null],
  ];
  for (const [nom, contenu] of refus) {
    test(`${nom}`, () => {
      const d = poche({ ...base, 'scripts/hors.test.ts': unTest('hors'), 'src/lisez-moi.md': 'x' });
      mkdirSync(join(d, 'src/dossier.test.ts'));
      const chemin = contenu === null ? 'liste-absente.txt' : liste(d, contenu.replace('__ABS__', join(d, 'src/a.test.ts')));
      const r = joue(d, ['--jouer', chemin]);
      assert.equal(r.status, 2, r.stdout + r.stderr);
      assert.deepEqual(etapes(d), [], 'une commande a été lancée avant le refus');
      assert.ok(!existsSync(join(d, 'resultats.tap')), 'un rapport a été écrit');
    });
  }

  test('--jouer sans chemin sort 2', () => {
    const d = poche(base);
    const r = joue(d, ['--jouer']);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.deepEqual(etapes(d), []);
  });

  test('--jouer mêlé à --local sort 2', () => {
    const d = poche(base);
    const r = joue(d, ['--local', '--jouer', liste(d, 'src/a.test.ts\n')]);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.deepEqual(etapes(d), []);
  });
});
