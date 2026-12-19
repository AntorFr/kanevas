// carte-allure: the 3D view's pure part — reading the core's maps, the orbiting camera. Expected values by hand; the maps are
// the real core's, loaded as the server loads it.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { chargerModule } from '../../../../../src/wasm/charger.ts';
import {
  approcher, camera, DISTANCE_MAX, DISTANCE_MIN, distanceInitiale, entreeCartes, graineCiel, lireCartes, LUNES_MAX, placerLunes,
  TANGAGE_MAX, tourner, type Parametres3D,
} from './vue-3d.ts';

interface Coeur { dessiner_cartes(e: string, c: number, v: number, a?: number, l?: string): Uint8Array; version_rendu(): number }

const proche = (a: number[], b: number[]) => a.every((x, i) => Math.abs(x - b[i]!) < 1e-9);

describe('les cartes du cœur', () => {
  test('lues : quatre cubes de six faces, l’anneau, les réglages', async () => {
    const c = await chargerModule<Coeur>('coeur');
    const o = c.dessiner_cartes(entreeCartes('gazeuse', 0.3, { graine: 3, anneau: true }), 32, c.version_rendu());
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
    const o = c.dessiner_cartes(entreeCartes('glace', 0.05, {}), 16, c.version_rendu());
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
  test('l’entrée des cartes : le type, la taille et l’aspect, un aspect absent vide, une taille absente omise', () => {
    assert.equal(entreeCartes('lave', undefined, undefined), '{"type":"lave","aspect":{}}');
    assert.equal(entreeCartes('glace', undefined, { graine: 2 }), '{"type":"glace","aspect":{"graine":2}}');
    assert.equal(entreeCartes('rocheux', 0.05, {}), '{"type":"rocheux","taille":0.05,"aspect":{}}');
    assert.ok(entreeCartes('rocheux', 0.05, {}).includes('"taille":0.05'));
  });
});

describe('les lunes autour de la planète', () => {
  // A planet whose axis leans 30° towards the viewer: the matrix's middle column is (0, cos 30°, sin 30°).
  const c30 = Math.cos(Math.PI / 6), s30 = Math.sin(Math.PI / 6);
  const p = (anneau: Parametres3D['anneau'] = null): Parametres3D => ({
    cote: 16, r: [[1, 0, 0], [0, c30, -s30], [0, s30, c30]], lumiere: { dir: [1, 0, 0], couleur: [1, 1, 1] }, ambiant: 0.03, enveloppe: 0,
    ciel: [1, 1, 1], brume: null, halo: null, anneau,
  });
  const axe = [0, c30, s30];
  const point = (a: number[], b: number[]) => a.reduce((t, x, i) => t + x * b[i]!, 0);
  const lune = (rang: number, heure = 0, taille = 0.2) => ({ entree: `{"rang":${rang}}`, rang, heure, taille });

  test('dans le plan de l’équateur, à 1,45 rayon plus la sienne plus 1,1 par rang', () => {
    const [a, b] = placerLunes(p(), 1, [lune(1), lune(2, 4)]);
    for (const l of [a!, b!]) assert.ok(Math.abs(point(l.centre, axe)) < 1e-9);
    assert.ok(Math.abs(Math.hypot(...a!.centre) - (1.45 + 0.2 + 1.1)) < 1e-9);
    assert.ok(Math.abs(Math.hypot(...b!.centre) - (1.45 + 0.2 + 2.2)) < 1e-9);
  });
  test('à son heure : six heures plus tard de l’autre côté, trois heures plus tard à angle droit', () => {
    const [a, b, c] = placerLunes(p(), 1, [lune(1, 0), lune(1, 6), lune(1, 3)]);
    assert.ok(proche(b!.centre, a!.centre.map((x) => -x)));
    assert.ok(Math.abs(point(a!.centre, c!.centre)) < 1e-9);
  });
  test('au-delà de l’anneau quand la planète en a un', () => {
    const [a] = placerLunes(p({ ri: 1.3, ro: 2.2, opacite: 0.8 }), 1, [lune(1)]);
    assert.ok(Math.abs(Math.hypot(...a!.centre) - (2.2 + 0.35 + 0.2 + 1.1)) < 1e-9);
  });
  test('sa taille contre celle de la planète, entre 0,06 et 0,5', () => {
    const [a, b, c] = placerLunes(p(), 2, [lune(1, 0, 0.5), lune(2, 0, 0.01), lune(3, 0, 3)]);
    assert.deepEqual([a!.rayon, b!.rayon, c!.rayon], [0.25, 0.06, 0.5]);
    assert.equal(placerLunes(p(), 0, [lune(1)])[0]!.rayon, 0.2);
  });
  test('les quatre plus proches seulement, la plus proche d’abord', () => {
    const l = placerLunes(p(), 1, [lune(5), lune(3), lune(1), lune(4), lune(2)]);
    assert.equal(LUNES_MAX, 4);
    assert.equal(l.length, 4);
    assert.deepEqual(l.map((x) => Math.round(Math.hypot(...x.centre) * 100) / 100), [2.75, 3.85, 4.95, 6.05]);
  });
});
