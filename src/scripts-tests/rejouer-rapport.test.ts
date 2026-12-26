// `rejouer:` writes the report the chain reads after it (`rapport: resultats.tap` of .sdlc.yaml) when
// asked to (`--rapport resultats.tap`): without it, `attester` can neither replay a carried red nor
// prove a correction's tests alone (« aucun rapport resultats.tap après la commande », 2026-12-01).
// Without the option it writes nothing: tests of the suite run the script from the repository's root,
// where the suite writes its own report (2026-12-02, reports lost mid-suite).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const jetables: string[] = [];
after(() => { for (const d of jetables) rmSync(d, { recursive: true, force: true }); });

const EN = "import assert from 'node:assert/strict';\nimport { describe, test } from 'node:test';\n";
const FICHIER = `${EN}describe('X', () => {\n  test('vert', () => { assert.ok(true); });\n  test('rouge', () => { assert.fail('rouge'); });\n});\n`;

const TEST_FACTICE = 'src/x.test.ts';
const GARDIEN_FRONTEND = 'frontend/src/.gardien';
const VERT_SEUL = `${EN}describe('X', () => {
  test('vert', () => { assert.ok(true); });
});
`;

function depot(fichier = VERT_SEUL): string {
  const d = mkdtempSync(join(tmpdir(), 'rejeu-rapport-'));
  jetables.push(d);
  cpSync(join(RACINE, 'scripts'), join(d, 'scripts'), { recursive: true });
  symlinkSync(join(RACINE, 'node_modules'), join(d, 'node_modules'));
  writeFileSync(join(d, 'package.json'), JSON.stringify({ type: 'module' }));
  // The throw-away repository's own sources, by file (the folders follow); not paths of this repository.
  for (const f of [TEST_FACTICE, GARDIEN_FRONTEND]) mkdirSync(dirname(join(d, f)), { recursive: true });
  writeFileSync(join(d, GARDIEN_FRONTEND), '');
  writeFileSync(join(d, TEST_FACTICE), fichier);
  return d;
}
const lance = (d: string, ...args: string[]) => {
  const env = { ...process.env, NODE_OPTIONS: '' };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, ['scripts/rejouer-tests.mjs', ...args], { cwd: d, encoding: 'utf8', env });
};
const rejoue = (d: string, ...noms: string[]) => lance(d, ...noms, '--rapport', 'resultats.tap');
const rapport = (d: string) => readFileSync(join(d, 'resultats.tap'), 'utf8');

describe('rejeu : le rapport resultats.tap', () => {
  test('un test nommé vert est écrit « ok » dans resultats.tap, sous son describe', () => {
    const d = depot();
    const r = rejoue(d, 'X > vert');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const tap = rapport(d);
    assert.match(tap, /^TAP version/m);
    assert.match(tap, /# Subtest: X$/m);
    assert.match(tap, /^\s+ok \d+ - vert$/m);
  });

  test('un test nommé rouge est écrit « not ok », et la sortie est non nulle', () => {
    const d = depot(FICHIER);
    const r = rejoue(d, 'X > rouge');
    assert.notEqual(r.status, 0);
    assert.match(rapport(d), /^\s+not ok \d+ - rouge$/m);
  });

  test('nommer vert à côté de rouge : sortie non nulle, les deux lignes au rapport', () => {
    const d = depot(FICHIER);
    const r = rejoue(d, 'X > vert');
    assert.notEqual(r.status, 0);
    assert.match(rapport(d), /^\s+ok \d+ - vert$/m);
    assert.match(rapport(d), /^\s+not ok \d+ - rouge$/m);
  });

  test("un rapport laissé par un run précédent est remplacé, jamais lu comme celui du rejeu", () => {
    const d = depot();
    writeFileSync(join(d, 'resultats.tap'), 'TAP version 13\nok 1 - périmé\n1..1\n');
    const r = rejoue(d, 'X > vert');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.doesNotMatch(rapport(d), /périmé/);
  });

  test("un nom qu'aucun fichier ne déclare sort 1 et ne laisse aucun rapport, même ancien", () => {
    const d = depot();
    writeFileSync(join(d, 'resultats.tap'), 'TAP version 13\nok 1 - périmé\n1..1\n');
    const r = rejoue(d, 'X > absent');
    assert.equal(r.status, 1);
    assert.equal(existsSync(join(d, 'resultats.tap')), false);
  });

  test("sans --rapport, rien n'est écrit ni effacé : le rapport de la suite, à la racine, reste intact", () => {
    const d = depot();
    writeFileSync(join(d, 'resultats.tap'), 'TAP version 13\nok 1 - la suite\n1..1\n');
    const vert = lance(d, 'X > vert');
    assert.equal(vert.status, 0, vert.stdout + vert.stderr);
    const absent = lance(d, 'X > absent');
    assert.equal(absent.status, 1);
    assert.equal(rapport(d), 'TAP version 13\nok 1 - la suite\n1..1\n');
  });

  test('--rapport sans fichier est refusé', () => {
    const r = lance(depot(), 'X > vert', '--rapport');
    assert.equal(r.status, 2);
  });

  test('le rapport lisible reste sur la sortie standard', () => {
    const d = depot();
    const r = rejoue(d, 'X > vert');
    assert.match(r.stdout, /vert/);
  });
});
