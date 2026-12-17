// The hexagons of a zone (carte-allure): the canvas draws a zone as its cases, so a zone drawn as a polygon covers every hexagon
// inside its contour, not its corners alone, and agrees with the zones the panel says a hexagon is in.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hexagonesDeZone } from './carte-cadrage.ts';
import { zonesDeHexagone } from './panneau-logique.ts';

const cles = (hs: { q: number; r: number }[]) => new Set(hs.map((h) => `${h.q},${h.r}`));
const losange = { contour: [[-3, 6], [1, 8], [-3, 10], [-6, 8]] as [number, number][] };

describe('hexagonesDeZone', () => {
  it('un polygone couvre ses sommets et son intérieur, rien au-delà', () => {
    const c = cles(hexagonesDeZone(losange));
    for (const k of ['-3,6', '1,8', '-3,10', '-6,8', '-3,8', '-2,8', '-4,9']) assert.ok(c.has(k), k);
    for (const k of ['2,8', '-3,11', '-7,8', '-3,5']) assert.ok(!c.has(k), k);
    assert.ok(c.size > 4, `${c.size} cases`);
  });
  it('mêmes cases que le panneau : une case est dessinée dans la zone si et seulement si le panneau l’y dit', () => {
    const c = cles(hexagonesDeZone(losange));
    for (let r = 4; r <= 12; r++) for (let q = -9; q <= 4; q++) {
      assert.equal(c.has(`${q},${r}`), zonesDeHexagone(q, r, [{ nom: 'Z', ...losange }]).length === 1, `${q},${r}`);
    }
  });
  it('des plages restent leurs cases, un contour vide n’en a aucune', () => {
    assert.deepEqual(hexagonesDeZone({ contour: [], plages: [[2, 0, 2], [3, 1, 1]] }), [{ q: 0, r: 2 }, { q: 1, r: 2 }, { q: 2, r: 2 }, { q: 1, r: 3 }]);
    assert.deepEqual(hexagonesDeZone({ contour: [] }), []);
  });
});
