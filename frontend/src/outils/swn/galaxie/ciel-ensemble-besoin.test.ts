import assert from 'node:assert/strict';
import { test } from 'node:test';
import { U, reperesReference } from './carte-geometrie.ts';

// Whole-feature tests of kanevas-carte-rendu-habillage-ciel on the pure drawing of the sky (B-115, E-23 « The sky of a system »),
// written from the sheet's exit criterion and docs/ecrans.md, not from the code. Expected values are literals.
// The starfield, belt and cloud tests went with their functions: carte-allure draws them as the reference map does (ciel-systeme.ts).

test('B-115 douze repères d’heure, juste au-delà du cercle de transition comme la carte de référence (carte-allure) : 3 h à l’est, 12 h en haut, tous de même longueur', () => {
  const r = reperesReference(6, 1);
  assert.deepEqual(r.map((x) => x.h).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const h3 = r.find((x) => x.h === 3)!, h12 = r.find((x) => x.h === 12)!;
  assert.ok(h3.x1 > 6.5 * U && h3.x2 > h3.x1 && Math.abs(h3.y1) < 1e-9, 'à l’est, au-delà du cercle de transition (6,5 U)');
  assert.ok(h12.y1 < -6.5 * U && h12.y2 < h12.y1 && Math.abs(h12.x1) < 1e-9, 'en haut');
  const longueur = (x: typeof h3) => Math.hypot(x.x2 - x.x1, x.y2 - x.y1);
  for (const x of r) assert.ok(Math.abs(longueur(x) - longueur(h3)) < 1e-6, `heure ${x.h}`);
});
