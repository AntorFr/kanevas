// The 3D view's pure calculs that `vue-3d.test.ts` leaves open (relecture `.agent/revues/carte-0.65.0/vue3d.md`): the sky's seed,
// the turn's matrix as WebGL reads it, the reading of the core's bytes, the drag's direction, the first distance's bounds.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { approcher, colonnes, distanceInitiale, distanceMaxLune, DISTANCE_MAX, DISTANCE_MIN, ECHANTILLONS_ANNEAU, graineCiel, lireCartes, tourner } from './vue-3d.ts';

describe('la graine du ciel', () => {
  test('est le FNV-1a 32 bits de l’entrée : le ciel d’un corps ne change pas d’une version à l’autre', () => {
    assert.equal(graineCiel(''), 0x811c9dc5);
    assert.equal(graineCiel('a'), 0xe40c292c);
    assert.equal(graineCiel('foobar'), 0xbf9cf968);
  });
});

describe('la matrice de la pose, en colonnes', () => {
  test('les rangées du cœur deviennent les colonnes de WebGL : la transposée', () => {
    assert.deepEqual(colonnes([[1, 2, 3], [4, 5, 6], [7, 8, 9]]), [1, 4, 7, 2, 5, 8, 3, 6, 9]);
  });
});

describe('la lecture des octets du cœur', () => {
  /** An answer of side `n` with the header `{cote: n}`, put at an odd offset of a larger buffer. */
  function reponse(n: number, decalage: number) {
    const entete = new TextEncoder().encode(JSON.stringify({ cote: n }));
    const corps = 4 * 6 * n * n * 4 + ECHANTILLONS_ANNEAU * 4;
    const tampon = new Uint8Array(decalage + 4 + entete.length + corps);
    new DataView(tampon.buffer).setUint32(decalage, entete.length, true);
    tampon.set(entete, decalage + 4);
    for (let i = decalage + 4 + entete.length; i < tampon.length; i++) tampon[i] = i % 251;
    return { octets: tampon.subarray(decalage), debut: decalage + 4 + entete.length };
  }
  test('un tampon qui ne commence pas à zéro est lu à sa place, sans copie : chaque carte, chaque face, l’anneau', () => {
    const n = 4;
    const { octets, debut } = reponse(n, 5);
    const k = lireCartes(octets);
    const face = n * n * 4;
    assert.equal(k.cubes[2]![3]!.buffer, octets.buffer);
    assert.equal(k.cubes[2]![3]![0], (debut + (2 * 6 + 3) * face) % 251);
    assert.equal(k.cubes[3]![5]![face - 1], (debut + (3 * 6 + 5) * face + face - 1) % 251);
    assert.equal(k.anneau.byteLength, ECHANTILLONS_ANNEAU * 4);
    assert.equal(k.anneau[0], (debut + 24 * face) % 251);
  });
  test('un octet de trop est refusé comme un octet de moins', () => {
    const { octets } = reponse(4, 0);
    const plus = new Uint8Array(octets.byteLength + 1);
    plus.set(octets);
    assert.throws(() => lireCartes(plus), /tronquées/);
    assert.throws(() => lireCartes(octets.subarray(0, octets.byteLength - 1)), /tronquées/);
  });
});

describe('le geste de la main', () => {
  const o = { lacet: 0, tangage: 0, distance: 5 };
  test('glisser vers la droite fait tourner le corps vers la droite (le lacet diminue), vers le bas fait monter la caméra', () => {
    assert.ok(tourner(o, 10, 0, 400).lacet < 0);
    assert.ok(tourner(o, 0, 10, 400).tangage > 0);
  });
  test('la distance et le centre ne bougent pas en tournant', () => {
    const l = { ...o, centre: [1, 2, 3] as [number, number, number], echelle: 0.1, max: 9 };
    assert.deepEqual({ ...tourner(l, 30, 20, 400), lacet: 0, tangage: 0 }, { ...l, lacet: 0, tangage: 0 });
  });
  test('une hauteur nulle ne divise pas par zéro', () => {
    assert.ok(Number.isFinite(tourner(o, 10, 10, 0).lacet));
  });
});

describe('les distances', () => {
  test('la distance de départ d’un corps seul reste dans [DISTANCE_MIN, DISTANCE_MAX] : plus loin avec un anneau', () => {
    for (const a of [false, true]) {
      const d = distanceInitiale(a);
      assert.ok(d >= DISTANCE_MIN && d <= DISTANCE_MAX);
    }
    assert.ok(distanceInitiale(true) > distanceInitiale(false));
  });
  test('la borne d’une lune ne descend jamais sous DISTANCE_MIN, même contre sa planète', () => {
    assert.equal(distanceMaxLune([0.1, 0, 0], 0.1), DISTANCE_MIN);
    assert.equal(distanceMaxLune([1000, 0, 0], 0.001), 30);
  });
  test('approcher d’un facteur 1 ne bouge pas, au-delà de la borne on s’arrête à elle, en deçà à DISTANCE_MIN', () => {
    const o = { lacet: 0, tangage: 0, distance: 10 };
    assert.equal(approcher(o, 1).distance, 10);
    assert.equal(approcher(o, 1e-9).distance, DISTANCE_MAX);
    assert.equal(approcher(o, 1e9).distance, DISTANCE_MIN);
  });
});
