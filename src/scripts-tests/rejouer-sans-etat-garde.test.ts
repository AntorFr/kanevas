// AD-niveau-6: no decision of scripts/rejouer-tests.mjs reads the existence of an artefact git ignores;
// the report it writes goes where --rapport says (`rapport:` of .sdlc.yaml), never read.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '../..');
const source = readFileSync(join(RACINE, 'scripts/rejouer-tests.mjs'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

describe('rejouer : aucun état gardé', () => {
  test("le script ne teste l'existence d'aucun chemin, ne nomme ni artefact ignoré ni rapport", () => {
    for (const api of ['existsSync', 'statSync', 'lstatSync', 'accessSync', 'fs.exists', 'fs.stat', 'fs.access', 'opendirSync']) {
      assert.ok(!source.includes(api), `${api} dans rejouer-tests.mjs`);
    }
    // nor an ignored artefact by name, and the report goes where --rapport says: never named, never read
    assert.deepEqual(source.split('\n').filter((l) => /dist|node_modules/.test(l)), []);
    assert.doesNotMatch(source, /resultats\.tap|readFileSync\(rapport/);
  });
});
