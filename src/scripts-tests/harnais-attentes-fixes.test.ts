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
  test('nominal : aucun fichier de src/ ne contient l’attente fixe de page', () => {
    const fichiers = sources(join(RACINE, 'src'));
    assert.ok(fichiers.length > 200, `le balayage ne voit que ${fichiers.length} fichiers`);
    const fautifs = fichiers.filter((f) => readFileSync(f, 'utf8').includes(MOT)).map((f) => f.slice(RACINE.length + 1));
    assert.deepEqual(fautifs, []);
  });

  test('bord : ni frontend/src ni scripts/ n’en contiennent', () => {
    const fichiers = [...sources(join(RACINE, 'frontend/src')), ...sources(join(RACINE, 'scripts'))];
    assert.ok(fichiers.length > 20, `le balayage ne voit que ${fichiers.length} fichiers`);
    const fautifs = fichiers.filter((f) => readFileSync(f, 'utf8').includes(MOT)).map((f) => f.slice(RACINE.length + 1));
    assert.deepEqual(fautifs, []);
  });
});
