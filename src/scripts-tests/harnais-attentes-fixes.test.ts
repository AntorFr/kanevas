// Split from src/e2e/harnais-besoin-ensemble.test.ts (L2 of the feature kanevas-harnais-preuve): the guard reads sources only,
// it launches no browser, so it lives out of the screen level and runs on any diff.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, test } from 'node:test';

const RACINE = resolve('.');

// The word is assembled: this file does not find itself.
const MOT = 'wait' + 'ForTimeout';

function sources(dossier: string): string[] {
  return readdirSync(dossier, { recursive: true })
    .map((f) => join(dossier, String(f)))
    .filter((f) => /\.(ts|tsx|js|mjs)$/.test(f) && !f.includes('node_modules'));
}

describe('L2 · les attentes fixes sont retirées', () => {
  // Panne visée : un fichier de test qui garde une pause de page de durée fixe.
  test('aucun fichier de src/, frontend/src ni scripts/ ne contient l’attente fixe de page', () => {
    const fichiers = ['src', 'frontend/src', 'scripts'].flatMap((d) => sources(join(RACINE, d)));
    assert.ok(fichiers.length > 0, 'le balayage ne voit aucun fichier');
    const fautifs = fichiers.filter((f) => readFileSync(f, 'utf8').includes(MOT)).map((f) => f.slice(RACINE.length + 1));
    assert.deepEqual(fautifs, []);
  });
});
