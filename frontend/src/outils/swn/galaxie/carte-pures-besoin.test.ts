// Pure helpers of the two maps that no test named yet: hexagon picking, sprite side, cloud centres, zone keys, point in a polygon,
// centres of the star ranks.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { centresDesRangs, centresNuage, coteDemande, type CorpsPlace } from './carte-geometrie.ts';
import { versHex, versPlan } from './geo.ts';
import { cleDeZone, dansPolygone } from './zones-affichage.ts';
import type { AstreSysteme, FormationSysteme } from './types.ts';

describe('versHex', () => {
  it('gives back the hexagon whose centre it is given, and its neighbour past the border', () => {
    for (const [q, r] of [[0, 0], [3, -2], [-4, 5], [7, 7]] as const) {
      const c = versPlan(q, r);
      assert.deepEqual(versHex(c.x, c.y), { q, r });
      assert.deepEqual(versHex(c.x + 0.2, c.y - 0.2), { q, r });
    }
    const voisin = versPlan(1, 0);
    assert.deepEqual(versHex(voisin.x - 0.1, voisin.y), { q: 1, r: 0 });
    assert.deepEqual(versHex(voisin.x - 1.0, voisin.y), { q: 0, r: 0 });
  });
  it('never returns a negative zero', () => {
    const h = versHex(0.01, 0.01);
    assert.ok(Object.is(h.q, 0) && Object.is(h.r, 0));
  });
});

describe('coteDemande', () => {
  it('rounds the screen side up to a multiple of 32, with a floor of 32 and a ceiling', () => {
    assert.equal(coteDemande(1), 32);
    assert.equal(coteDemande(32), 32);
    assert.equal(coteDemande(33), 64);
    assert.equal(coteDemande(40, 2), 96);
    assert.equal(coteDemande(10_000), 512);
    assert.equal(coteDemande(300, 1, 128), 128);
  });
});

const formation = (parametres: Record<string, unknown>) => ({ parametres }) as unknown as FormationSysteme;

describe('centresNuage', () => {
  it('reads the listed centres, clamps a size to 0.1 and ignores malformed ones', () => {
    assert.deepEqual(centresNuage(formation({ centres: [[3, 2, 4], [1, 1, 0], [1, 2], 'x'] })), [[3, 2, 4], [1, 1, 0.1]]);
  });
  it('falls back to one centre at the orbit and hour of the cloud', () => {
    assert.deepEqual(centresNuage(formation({ orbite: 5, heure: 7 })), [[5, 7, 1]]);
    assert.deepEqual(centresNuage(formation({ centres: [] })), [[0, 0, 1]]);
  });
});

describe('cleDeZone', () => {
  it('is the key, else the id as text', () => {
    assert.equal(cleDeZone({ id: 4, cle: 'abc' }), 'abc');
    assert.equal(cleDeZone({ id: 4 }), '4');
  });
});

describe('dansPolygone', () => {
  const carre: [number, number][] = [[0, 0], [4, 0], [4, 4], [0, 4]];
  it('is true inside and on the edge or a corner, false outside', () => {
    assert.equal(dansPolygone([2, 2], carre), true);
    assert.equal(dansPolygone([4, 2], carre), true);
    assert.equal(dansPolygone([0, 0], carre), true);
    assert.equal(dansPolygone([5, 2], carre), false);
    assert.equal(dansPolygone([2, -0.5], carre), false);
  });
  it('holds for a concave polygon: the notch is outside', () => {
    const u: [number, number][] = [[0, 0], [6, 0], [6, 6], [4, 6], [4, 2], [2, 2], [2, 6], [0, 6]];
    assert.equal(dansPolygone([3, 4], u), false);
    assert.equal(dansPolygone([1, 4], u), true);
    assert.equal(dansPolygone([3, 1], u), true);
  });
});

const corps = (genre: AstreSysteme['genre'], rang: number, x: number, y: number, serree = false): CorpsPlace => ({
  cle: `${genre}${rang}${x}`, genre: genre as CorpsPlace['genre'], nom: null, x, y, aspect: '{}', decalage: [0, 0],
  astre: { genre, etoile_rang: rang, aspect: serree ? { serree: true } : undefined } as unknown as AstreSysteme,
});

describe('centresDesRangs', () => {
  it('puts the main rank at the origin and a companion at its own place', () => {
    const m = centresDesRangs([corps('etoile', 0, 5, 5), corps('etoile', 1, 40, -8)]);
    assert.deepEqual(m.get(0), { x: 0, y: 0 });
    assert.deepEqual(m.get(1), { x: 40, y: -8 });
  });
  it('gives each star of a tight couple its own centre only when a body turns round the couple', () => {
    const couple = [corps('etoile', 0, 3, 1), corps('etoile', 1, -3, -1, true)];
    assert.deepEqual(centresDesRangs(couple).get(0), { x: 0, y: 0 });
    assert.deepEqual(centresDesRangs([...couple, corps('planete', 1, 20, 0)]).get(0), { x: 3, y: 1 });
  });
});
