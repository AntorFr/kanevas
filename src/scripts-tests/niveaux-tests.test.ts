import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
// @ts-expect-error plain .mjs module shared with the scripts (no declaration file)
import * as niveaux from '../../scripts/niveaux-tests.mjs';

const { choisirFichiers } = niveaux as { choisirFichiers: (f: string[], o?: { local?: boolean }) => string[] };

const FICHIERS = ['src/e2e/a.test.ts', 'src/routes/b.test.ts', 'src/services/c.test.ts', 'src/services/c.ts', 'frontend/src/d.test.ts'];

describe('niveaux de la suite', () => {
  test('la suite entière garde tous les fichiers de test', () => {
    assert.equal(choisirFichiers(FICHIERS).length, 4);
  });
});
