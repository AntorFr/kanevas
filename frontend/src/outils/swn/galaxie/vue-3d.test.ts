// carte-allure: the 3D view's pure part — reading the core's maps, the orbiting camera. Expected values by hand; the maps are
// the real core's, loaded as the server loads it.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { chargerModule } from '../../../../../src/wasm/charger.ts';
import {
  approcher, camera, DISTANCE_MAX, DISTANCE_MIN, distanceInitiale, entreeCartes, graineCiel, lireCartes, TANGAGE_MAX, tourner,
} from './vue-3d.ts';

interface Coeur { dessiner_cartes(e: string, c: number, v: number, a?: number, l?: string): Uint8Array; version_rendu(): number }

const proche = (a: number[], b: number[]) => a.every((x, i) => Math.abs(x - b[i]!) < 1e-9);

describe('les cartes du cœur', () => {
  test('lues : quatre cubes de six faces, l’anneau, les réglages', async () => {
    const c = await chargerModule<Coeur>('coeur');
    const o = c.dessiner_cartes(entreeCartes('gazeuse', { graine: 3, anneau: true }), 32, c.version_rendu());
    const k = lireCartes(o);
    assert.equal(k.cote, 32);
    assert.equal(k.cubes.length, 4);
    for (const faces of k.cubes) {
      assert.equal(faces.length, 6);
      for (const f of faces) assert.equal(f.byteLength, 32 * 32 * 4);
    }
    assert.equal(k.anneau.byteLength, 1024 * 4);
    assert.ok(k.parametres.anneau && k.parametres.anneau.ro > k.parametres.anneau.ri);
    assert.equal(k.parametres.r.length, 3);
    // a ring is somewhere full
    assert.ok(k.anneau.some((b, i) => i % 4 === 3 && b > 100));
  });
  test('une réponse tronquée est refusée', async () => {
    const c = await chargerModule<Coeur>('coeur');
    const o = c.dessiner_cartes(entreeCartes('glace', {}), 16, c.version_rendu());
    assert.throws(() => lireCartes(o.subarray(0, o.byteLength - 4)));
    assert.throws(() => lireCartes(new Uint8Array(2)));
  });
});

describe('la caméra en orbite', () => {
  test('au départ, elle est devant le corps, sur l’axe de la vue de la photo, le haut en haut', () => {
    const cam = camera({ lacet: 0, tangage: 0, distance: 5 });
    assert.ok(proche(cam.position, [0, 0, 5]));
    assert.ok(proche(cam.avant, [0, 0, -1]));
    assert.ok(proche(cam.droite, [1, 0, 0]));
    assert.ok(proche(cam.haut, [0, 1, 0]));
  });
  test('un quart de tour de lacet la met à droite du corps', () => {
    const cam = camera({ lacet: Math.PI / 2, tangage: 0, distance: 2 });
    assert.ok(proche(cam.position, [2, 0, 0]));
    assert.ok(proche(cam.avant, [-1, 0, 0]));
  });
  test('glisser toute la hauteur tourne d’un demi-tour ; le tangage s’arrête avant les pôles', () => {
    const o = tourner({ lacet: 0, tangage: 0, distance: 5 }, 400, 0, 400);
    assert.ok(Math.abs(Math.abs(o.lacet) - Math.PI) < 1e-9);
    assert.equal(tourner({ lacet: 0, tangage: 0, distance: 5 }, 0, 10_000, 400).tangage, TANGAGE_MAX);
    assert.equal(tourner({ lacet: 0, tangage: 0, distance: 5 }, 0, -10_000, 400).tangage, -TANGAGE_MAX);
  });
  test('approcher reste entre les distances bornées', () => {
    assert.equal(approcher({ lacet: 0, tangage: 0, distance: 5 }, 1000).distance, DISTANCE_MIN);
    assert.equal(approcher({ lacet: 0, tangage: 0, distance: 5 }, 0.001).distance, DISTANCE_MAX);
    assert.equal(approcher({ lacet: 0, tangage: 0, distance: 5 }, 2).distance, 2.5);
  });
  test('au départ, le corps est aussi grand que dans sa photo : un corps à anneau plus loin', () => {
    const [seul, anneau] = [distanceInitiale(false), distanceInitiale(true)];
    assert.ok(anneau > seul * 1.8);
    // the body's angular radius over the half field: 0.33 of the height, so 0.66 of the half height
    const part = (d: number) => Math.tan(Math.asin(1 / d)) / Math.tan((35 * Math.PI) / 360);
    assert.ok(Math.abs(part(seul) - 0.66) < 1e-9);
    assert.ok(Math.abs(part(anneau) - 0.33) < 1e-9);
  });
});

describe('le ciel et l’entrée', () => {
  test('un corps a toujours le même ciel, un autre un autre', () => {
    assert.equal(graineCiel('{"type":"glace"}'), graineCiel('{"type":"glace"}'));
    assert.notEqual(graineCiel('{"type":"glace"}'), graineCiel('{"type":"lave"}'));
  });
  test('l’entrée des cartes : le type et l’aspect, un aspect absent vide', () => {
    assert.equal(entreeCartes('lave', undefined), '{"type":"lave","aspect":{}}');
    assert.equal(entreeCartes('glace', { graine: 2 }), '{"type":"glace","aspect":{"graine":2}}');
  });
});
