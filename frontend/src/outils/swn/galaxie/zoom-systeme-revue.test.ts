// The zoom bounds of a system map (kanevas-carte-rendu-plein-ecran-systeme: CS-31, AD-pleinecran-1), written from the exit criterion:
// on 12 bodies, the narrowest gap between orbits, as fitted, fills 90 % of the smaller dimension at the highest zoom; the lowest is 1.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ZOOM_ABSOLU_MAX, disposer, ecartsOrbites, zoomMaxSysteme, type Plan } from './carte-geometrie.ts';
import type { AstreSysteme, InterieurSysteme } from './types.ts';

const plan: Plan = (r, h) => [r * Math.sin((h * Math.PI) / 6), -r * Math.cos((h * Math.PI) / 6)];
const astre = (cle: string, o: Partial<AstreSysteme> = {}): AstreSysteme => ({
  cle, genre: 'planete', parent_cle: null, etoile_rang: 0, type: 'tellurique', nom: cle, orbite: 2, heure: 3, taille: 0.1, ...o,
});
// A star and 11 planets at orbits 1, 2, 4, 5 … : the narrowest gap is one orbit step.
const orbites = [1, 2, 4, 5, 7, 8, 10, 12, 15, 18, 22];
const douze: AstreSysteme[] = [
  astre('soleil', { genre: 'etoile', type: 'etoile', orbite: null }),
  ...orbites.map((o, i) => astre(`p${i}`, { orbite: o, heure: i + 1 })),
];
const systeme = (astres: AstreSysteme[]): InterieurSysteme => ({ q: 0, r: 0, nom: 's', etat: 'defini', astres, formations: [] });

describe('zoomMaxSysteme sur 12 astres', () => {
  const dispo = disposer(systeme(douze), plan);
  const ecarts = [...ecartsOrbites(dispo.corps).values()].filter((e) => e > 0);
  it('la fixture a bien 12 astres et un écart le plus étroit connu', () => {
    assert.equal(dispo.corps.length, 12);
    assert.equal(Math.min(...ecarts), 44, 'un pas d’orbite = U');
  });
  for (const [l, h] of [[1440, 780], [390, 500], [800, 800]] as const) {
    it(`${l}×${h} : à ce zoom l’écart le plus étroit, tel qu’ajusté, tient 90 % de la plus petite dimension`, () => {
      for (const ajuste of [0.5, 1, 1.7]) {
        const ecartPx = Math.min(...ecarts) * ajuste;
        const z = zoomMaxSysteme(ecartPx, l, h);
        assert.ok(z >= 1 && z <= ZOOM_ABSOLU_MAX);
        if (z > 1 && z < ZOOM_ABSOLU_MAX) assert.ok(Math.abs(ecartPx * z - 0.9 * Math.min(l, h)) < 1e-6, `${ecartPx * z} / ${0.9 * Math.min(l, h)}`);
      }
    });
  }
  it('le zoom minimal vaut 1 : un écart plus large que la fenêtre ne donne pas moins', () => {
    assert.equal(zoomMaxSysteme(5000, 1440, 780), 1);
    assert.equal(zoomMaxSysteme(0.9 * 780 / 1, 1440, 780), 1);
  });
  it('une fenêtre plus petite donne un zoom plus bas, un écart plus étroit un zoom plus haut', () => {
    assert.ok(zoomMaxSysteme(20, 390, 500) < zoomMaxSysteme(20, 1440, 780));
    assert.ok(zoomMaxSysteme(10, 1440, 780) > zoomMaxSysteme(20, 1440, 780));
  });
  it('dimension nulle ou non finie : jamais en dessous de 1, jamais NaN', () => {
    for (const [l, h] of [[0, 0], [NaN, 500], [500, NaN], [-5, 100], [Infinity, Infinity]] as const) {
      const z = zoomMaxSysteme(20, l, h);
      assert.ok(Number.isFinite(z) && z >= 1, `${l}×${h} → ${z}`);
    }
  });
});
