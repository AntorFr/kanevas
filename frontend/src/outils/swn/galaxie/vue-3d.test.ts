// carte-allure: the 3D view's pure part — reading the core's maps, the orbiting camera. Expected values by hand; the maps are
// the real core's, loaded as the server loads it.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { chargerModule } from '../../../../../src/wasm/charger.ts';
import {
  approcher, camera, CHAMP, distanceMaxPlanete, lunesDeScene, distanceMaxLune, poseLune, DISTANCE_MAX, DISTANCE_MIN, distanceDepart, distanceInitiale, entreeCartes, graineCiel, lireCartes, LUEUR_ANNEAU,
  LUNE_CROISSANCE, LUNE_ECART, LUNE_PREMIERE, LUNES_MAX, OMBRE_ANNEAU, PENOMBRE_ANNEAU, placerLunes, RAYON_LUNE_MAX, RAYON_LUNE_MIN,
  TANGAGE_MAX, tourner, type Parametres3D,
} from './vue-3d.ts';
import { SCENE } from './vue-3d-gl.ts';
import { MAX_LUNES } from '../../../../../src/services/swn/atlas.ts';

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

  const dist = (l: { centre: number[] }) => Math.hypot(l.centre[0]!, l.centre[1]!, l.centre[2]!);
  const annelee = { ri: 1.3, ro: 2.2, opacite: 0.8 };
  test('dans le plan de l’équateur, de LUNE_PREMIERE vers l’extérieur, les écarts croissant', () => {
    const l = placerLunes(p(), 1, [lune(1), lune(2, 4), lune(3, 8), lune(4, 2)]);
    for (const x of l) assert.ok(Math.abs(point(x.centre, axe)) < 1e-9);
    const d = l.map(dist);
    assert.ok(Math.abs(d[0]! - LUNE_PREMIERE) < 1e-9);
    assert.ok(Math.abs(d[1]! - d[0]! - LUNE_ECART) < 1e-9);
    assert.ok(Math.abs(d[2]! - d[1]! - LUNE_ECART * LUNE_CROISSANCE) < 1e-9);
    for (let i = 1; i < d.length; i++) assert.ok(d[i]! > d[i - 1]!);
    for (let i = 2; i < d.length; i++) assert.ok(d[i]! - d[i - 1]! > d[i - 1]! - d[i - 2]!);
  });
  test('à son heure : six heures plus tard de l’autre côté, trois heures plus tard à angle droit', () => {
    const [a] = placerLunes(p(), 1, [lune(1, 0)]);
    const [b] = placerLunes(p(), 1, [lune(1, 6)]);
    const [c] = placerLunes(p(), 1, [lune(1, 3)]);
    assert.ok(proche(b!.centre, a!.centre.map((x) => -x)));
    assert.ok(Math.abs(point(a!.centre, c!.centre)) < 1e-9);
  });
  test('les lunes autour de la planète : au-delà de l’anneau, à 1,5 rayon de son bord au moins', () => {
    for (const ro of [1.5, 2.2, 3.5]) {
      const [a, b] = placerLunes(p({ ...annelee, ro }), 1, [lune(1), lune(2)]);
      assert.ok(dist(a!) >= ro + 1.5 - 1e-9);
      assert.ok(dist(b!) > dist(a!));
    }
    // a small ring leaves the first moon at LUNE_PREMIERE
    assert.ok(Math.abs(dist(placerLunes(p({ ...annelee, ro: 1.5 }), 1, [lune(1)])[0]!) - LUNE_PREMIERE) < 1e-9);
  });
  test('sa taille contre celle de la planète, entre RAYON_LUNE_MIN et RAYON_LUNE_MAX (0,10)', () => {
    assert.equal(RAYON_LUNE_MAX, 0.1);
    const [a, b, c] = placerLunes(p(), 2, [lune(1, 0, 0.15), lune(2, 0, 0.01), lune(3, 0, 3)]);
    assert.ok(Math.abs(a!.rayon - 0.075) < 1e-12);
    assert.deepEqual([b!.rayon, c!.rayon], [RAYON_LUNE_MIN, RAYON_LUNE_MAX]);
    assert.ok(RAYON_LUNE_MIN > 0 && RAYON_LUNE_MIN < RAYON_LUNE_MAX);
  });
  test('un rapport de 0 à 2, avec ou sans anneau : le rayon reste dans les bornes', () => {
    for (const anneau of [null, annelee]) {
      for (let k = 0; k <= 40; k++) {
        const r = placerLunes(p(anneau), 1, [lune(1, 0, k / 20)])[0]!.rayon;
        assert.ok(r <= 0.1 && r >= RAYON_LUNE_MIN, `rapport ${k / 20} : ${r}`);
      }
    }
    // a mother of size 0 (or none known) gives the largest, not NaN
    assert.equal(placerLunes(p(), 0, [lune(1)])[0]!.rayon, RAYON_LUNE_MAX);
  });
  test('toutes les lunes sont placées, la plus proche d’abord (plus de plafond de quatre)', () => {
    const l = placerLunes(p(), 1, [lune(5), lune(3), lune(1), lune(4), lune(2)]);
    assert.equal(l.length, 5);
    const d = l.map(dist);
    assert.deepEqual([...d].sort((x, y) => x - y), d);
    assert.ok(Math.abs(d[0]! - LUNE_PREMIERE) < 1e-9);
    // 5 lunes in disorder: ranked by `rang`, at distanceLune(0…4) = 4 + 2 (1.6^i − 1) / 0.6, by hand
    const attendu = [4, 6, 9.2, 14.32, 22.512];
    d.forEach((x, i) => assert.ok(Math.abs(x - attendu[i]!) < 1e-9, `lune ${i} : ${x}`));
    // the rank, not the order given, decides: the 3rd given (rang 1) is the nearest
    const [premiere] = placerLunes(p(), 1, [lune(5, 0), lune(1, 6)]);
    assert.ok(proche(premiere!.centre, placerLunes(p(), 1, [lune(1, 6)])[0]!.centre));
  });
  test('trente lunes en donnent trente ; LUNES_MAX vaut 24, comme MAX_LUNES de l’atlas', () => {
    const trente = Array.from({ length: 30 }, (_, i) => lune(30 - i, i % 12));
    assert.equal(placerLunes(p(), 1, trente).length, 30);
    assert.equal(LUNES_MAX, 24);
    assert.equal(MAX_LUNES, 24);
  });
  test('à la distance de départ, dans un cadre de 600 px, chaque lune a un disque d’au moins 1 px de rayon', () => {
    for (const anneau of [null, annelee, { ...annelee, ro: 3.5 }]) {
      for (const taille of [0, 0.001, 0.2, 5]) {
        for (const heure of [0, 3, 6, 9]) {
          const l = placerLunes(p(anneau), 1, [lune(1, heure, taille), lune(2, (heure + 5) % 12, taille), lune(3, heure, taille), lune(4, heure, taille)]);
          const cam = camera({ lacet: 0, tangage: 0, distance: distanceDepart(anneau !== null, l) });
          for (const x of l) {
            const d = Math.hypot(...x.centre.map((v, k) => v - cam.position[k]!));
            const px = (x.rayon / (d * Math.tan(CHAMP / 2))) * 300;
            assert.ok(px >= 1, `ro ${anneau?.ro} taille ${taille} heure ${heure} : ${px} px`);
          }
        }
      }
    }
  });
});

describe('la distance de départ', () => {
  const annelee = { ri: 1.3, ro: 2.2, opacite: 0.8 };
  const base = (anneau: Parametres3D['anneau']): Parametres3D => ({
    cote: 16, r: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], lumiere: { dir: [1, 0, 0], couleur: [1, 1, 1] }, ambiant: 0.03, enveloppe: 0,
    ciel: [1, 1, 1], brume: null, halo: null, anneau,
  });
  const lune = (rang: number) => ({ entree: '{}', rang, heure: 0, taille: 0.1 });
  test('sans lune, c’est la distance initiale', () => {
    assert.equal(distanceDepart(false, []), distanceInitiale(false));
    assert.equal(distanceDepart(true, []), distanceInitiale(true));
  });
  test('avec des lunes : le bord de la plus proche à 0,9 de la demi-hauteur, au plus près', () => {
    for (const anneau of [null, annelee, { ...annelee, ro: 3.5 }]) {
      const l = placerLunes(base(anneau), 1, [lune(1), lune(2), lune(3), lune(4)]);
      const a1 = Math.hypot(...l[0]!.centre);
      const attendu = Math.max(distanceInitiale(anneau !== null), (a1 + l[0]!.rayon) / (0.9 * Math.tan(CHAMP / 2)));
      const d = distanceDepart(anneau !== null, l);
      assert.ok(Math.abs(d / attendu - 1) < 0.01, `${d} contre ${attendu}`);
      assert.ok(d >= distanceInitiale(anneau !== null));
    }
  });
  test('DISTANCE_MAX cadre la plus lointaine des lunes, même autour du plus grand anneau', () => {
    const l = placerLunes(base({ ri: 2, ro: 3.5, opacite: 1 }), 1, [lune(1), lune(2), lune(3), lune(4)]);
    const far = l[3]!;
    assert.ok(DISTANCE_MAX >= (Math.hypot(...far.centre) + far.rayon) / (0.9 * Math.tan(CHAMP / 2)) - 1e-9);
    assert.ok(distanceDepart(true, l) <= DISTANCE_MAX);
  });
});

describe('l’ombre des anneaux', () => {
  test('bornes : au plus 80 % retirés, une pénombre d’au moins 2 px, une lueur', () => {
    assert.ok(OMBRE_ANNEAU <= 0.8 && OMBRE_ANNEAU > 0);
    assert.ok(PENOMBRE_ANNEAU >= 2);
    assert.ok(LUEUR_ANNEAU > 0);
  });
  test('le shader porte ces valeurs, et plus l’ancien 0,92', () => {
    assert.ok(SCENE.includes(String(OMBRE_ANNEAU)));
    assert.ok(SCENE.includes(String(PENOMBRE_ANNEAU)) || SCENE.includes(`${PENOMBRE_ANNEAU}.0`));
    assert.ok(SCENE.includes(String(LUEUR_ANNEAU)));
    assert.ok(!SCENE.includes('1.0 - 0.92 * ombre'));
    assert.ok(!/\b0\.92\b(?!, 0\.96)/.test(SCENE.replace('vec3(0.92, 0.96, 1.0)', '')));
    assert.ok(SCENE.includes(`1.0 - ${OMBRE_ANNEAU} * ombre`));
  });
});

describe('la vue d’une lune devant sa planète', () => {
  const annelee = { ri: 1.3, ro: 2.2, opacite: 0.8 };
  const planete = (anneau: Parametres3D['anneau']): Parametres3D => ({
    cote: 16, r: [[1, 0, 0], [0, 0.8, -0.6], [0, 0.6, 0.8]], lumiere: { dir: [1, 0, 0], couleur: [1, 1, 1] }, ambiant: 0.03, enveloppe: 0,
    ciel: [1, 1, 1], brume: null, halo: null, anneau,
  });
  const lune = (rang: number, heure: number, taille: number) => ({ entree: '{}', rang, heure, taille });
  const norme = (v: number[]) => Math.hypot(v[0]!, v[1]!, v[2]!);
  /** The distance from the origin (the planet's centre, radius 1) to the segment `a`–`b`. */
  const distSegment = (a: number[], b: number[]) => {
    const d = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
    const t = Math.max(0, Math.min(1, -(a[0]! * d[0]! + a[1]! * d[1]! + a[2]! * d[2]!) / (d[0]! ** 2 + d[1]! ** 2 + d[2]! ** 2)));
    return norme([a[0]! + t * d[0]!, a[1]! + t * d[1]!, a[2]! + t * d[2]!]);
  };
  /** Every moon `placerLunes` can give: ratios 0 to 2, with and without a ring, four ranks, several hours. */
  const lunes = () => {
    const out: { centre: [number, number, number]; rayon: number; titre: string }[] = [];
    for (const anneau of [null, annelee, { ...annelee, ro: 3.5 }]) {
      for (const taille of [0, 0.05, 0.2, 0.5, 1, 2]) {
        for (const heure of [0, 3, 7.5]) {
          placerLunes(planete(anneau), 1, [lune(1, heure, taille), lune(2, heure + 1, taille), lune(3, heure + 2, taille), lune(4, heure + 4, taille)])
            .forEach((l, i) => out.push({ ...l, titre: `anneau ${anneau?.ro ?? 'aucun'}, taille ${taille}, heure ${heure}, rang ${i + 1}` }));
        }
      }
    }
    return out;
  };

  test('camera : avec un centre, l’avant va vers ce centre et la position est à distance × échelle de lui', () => {
    const centre: [number, number, number] = [3, -2, 5];
    const cam = camera({ lacet: 0.7, tangage: 0.3, distance: 4, centre, echelle: 0.1 });
    const v = [centre[0] - cam.position[0], centre[1] - cam.position[1], centre[2] - cam.position[2]];
    assert.ok(Math.abs(norme(v) - 0.4) < 1e-9, `distance ${norme(v)}`);
    assert.ok(proche(cam.avant, v.map((x) => x / 0.4)));
    // without a centre, the origin as before
    assert.ok(proche(camera({ lacet: 0, tangage: 0, distance: 5 }).position, [0, 0, 5]));
  });

  test('la borne de recul vaut min(30, (a − 1,5) / r) au plus, et approcher la respecte', () => {
    for (const l of lunes()) {
      const a = norme(l.centre);
      const max = distanceMaxLune(l.centre, l.rayon);
      assert.ok(max <= Math.min(30, (a - 1.5) / l.rayon) + 1e-9 && max >= DISTANCE_MIN, `${l.titre}: ${max}`);
      const loin = approcher({ lacet: 0, tangage: 0, distance: DISTANCE_MIN, centre: l.centre, echelle: l.rayon }, 1e-6);
      assert.ok(Math.abs(loin.distance - max) < 1e-9, `${l.titre}: reculer sans fin s’arrête à ${max}, pas ${loin.distance}`);
      const pres = approcher({ lacet: 0, tangage: 0, distance: 2, centre: l.centre, echelle: l.rayon }, 1e6);
      assert.equal(pres.distance, DISTANCE_MIN);
    }
  });

  test('jamais la planète entre la caméra et la lune, la caméra plus près de la lune, sur toute la grille de poses', () => {
    let n = 0;
    for (const l of lunes()) {
      const max = distanceMaxLune(l.centre, l.rayon);
      for (let i = 0; i < 12; i++) {
        for (const tangage of [-TANGAGE_MAX, -0.6, 0, 0.6, TANGAGE_MAX]) {
          for (const f of [0, 0.25, 0.5, 1]) {
            const o = { lacet: (i * Math.PI) / 6, tangage, distance: DISTANCE_MIN + f * (max - DISTANCE_MIN), centre: l.centre, echelle: l.rayon };
            const cam = camera(o).position;
            assert.ok(distSegment(cam, l.centre) > 1, `${l.titre}, pose ${JSON.stringify([i, tangage, f])}: la planète coupe la vue`);
            assert.ok(norme([cam[0] - l.centre[0], cam[1] - l.centre[1], cam[2] - l.centre[2]]) < norme(cam), `${l.titre}: la caméra est plus près de la planète`);
            n++;
          }
        }
      }
    }
    assert.ok(n > 5000);
  });

  test('la pose de départ : la planète dans le quart bas droit du cadre, devant la lune', () => {
    const tan = Math.tan(CHAMP / 2);
    for (const l of lunes()) {
      const o = poseLune(l.centre, l.rayon);
      assert.deepEqual([o.centre, o.echelle], [l.centre, l.rayon]);
      assert.ok(o.distance >= DISTANCE_MIN && o.distance <= distanceMaxLune(l.centre, l.rayon) + 1e-9, l.titre);
      const cam = camera(o);
      const m = [-cam.position[0], -cam.position[1], -cam.position[2]];
      const z = m[0]! * cam.avant[0] + m[1]! * cam.avant[1] + m[2]! * cam.avant[2];
      assert.ok(z > 0, `${l.titre}: la planète derrière la caméra`);
      const x = (m[0]! * cam.droite[0] + m[1]! * cam.droite[1] + m[2]! * cam.droite[2]) / (z * tan * (4 / 3));
      const y = (m[0]! * cam.haut[0] + m[1]! * cam.haut[1] + m[2]! * cam.haut[2]) / (z * tan);
      assert.ok(x > 0 && x < 1 && y < 0 && y > -1, `${l.titre}: la planète en (${x.toFixed(2)}, ${y.toFixed(2)})`);
    }
  });

  describe('la pose d’une lune est celle d’un corps seul, sa planète d’autant plus petite que son orbite est lointaine (AD-vue3d-lunes-3)', () => {
    const tan = Math.tan(CHAMP / 2);
    /** Per moon rank: the camera's distance in moon radii, the planet's apparent radius over the moon's, the planet's projection, the planet/moon nearness. */
    const mesures = (anneau: Parametres3D['anneau'], n: number, taille: number) => {
      const places = placerLunes(planete(anneau), 1, Array.from({ length: n }, (_, i) => lune(i + 1, 1.5 * i, taille)));
      return places.map((l) => {
        const o = poseLune(l.centre, l.rayon);
        const cam = camera(o);
        const c = cam.position;
        const dl = norme([c[0] - l.centre[0], c[1] - l.centre[1], c[2] - l.centre[2]]);
        const m = [-c[0], -c[1], -c[2]];
        const z = m[0]! * cam.avant[0] + m[1]! * cam.avant[1] + m[2]! * cam.avant[2];
        const x = (m[0]! * cam.droite[0] + m[1]! * cam.droite[1] + m[2]! * cam.droite[2]) / (z * tan * (4 / 3));
        const y = (m[0]! * cam.haut[0] + m[1]! * cam.haut[1] + m[2]! * cam.haut[2]) / (z * tan);
        return { distance: o.distance, rapport: Math.asin(1 / norme(c)) / Math.asin(l.rayon / dl), x, y, dPlanete: norme(c), dLune: dl };
      });
    };
    const decroit = (r: { rapport: number }[]) => r.every((v, i) => i === 0 || v.rapport < r[i - 1]!.rapport);

    for (const taille of [0.1, 0.04]) {
      test(`gazeuse sans anneau à cinq lunes de taille ${taille} : distanceInitiale(false), rapport 0,7–1,5 / 0,35–0,75 / ≤ 0,3, décroissant, planète vers (0,5 ; −0,5)`, () => {
        const r = mesures(null, 5, taille);
        for (const [i, v] of r.entries()) assert.ok(Math.abs(v.distance - distanceInitiale(false)) < 1e-9, `rang ${i + 1}: distance ${v.distance}`);
        assert.ok(r[0]!.rapport >= 0.7 && r[0]!.rapport <= 1.5, `1re: ${r[0]!.rapport}`);
        assert.ok(r[2]!.rapport >= 0.35 && r[2]!.rapport <= 0.75, `3e: ${r[2]!.rapport}`);
        assert.ok(r[4]!.rapport <= 0.3, `5e: ${r[4]!.rapport}`);
        assert.ok(decroit(r), `décroissance: ${r.map((v) => v.rapport.toFixed(3))}`);
        for (const [i, v] of r.entries()) assert.ok(Math.hypot(v.x - 0.5, v.y + 0.5) < 0.05, `rang ${i + 1}: planète en (${v.x.toFixed(3)}, ${v.y.toFixed(3)})`);
      });
    }

    test('planète annelée (ro 3,5) à six lunes : le rapport décroît strictement du 1er au 6e rang', () => {
      for (const taille of [0.1, 0.04]) {
        const r = mesures({ ri: 1.3, ro: 3.5, opacite: 0.8 }, 6, taille);
        assert.ok(decroit(r), `taille ${taille}: ${r.map((v) => v.rapport.toFixed(3))}`);
        for (const v of r) assert.ok(Math.abs(v.distance - distanceInitiale(false)) < 1e-9 || v.distance <= distanceInitiale(false), `distance ${v.distance}`);
      }
    });

    test('la caméra ne passe jamais la planète : plus proche de la lune que de la planète, du 1er au dernier rang', () => {
      for (const [anneau, n] of [[null, 5], [{ ri: 1.3, ro: 3.5, opacite: 0.8 }, 6], [null, 24]] as const) {
        for (const taille of [0.1, 0.04]) {
          for (const [i, v] of mesures(anneau, n, taille).entries()) assert.ok(v.dLune < v.dPlanete, `${anneau?.ro ?? 'sans anneau'}, taille ${taille}, rang ${i + 1}: ${v.dLune} ≥ ${v.dPlanete}`);
        }
      }
    });

    test('repli : si le centre de la planète ne se met pas à 0,05 de (0,5 ; −0,5), la caméra est du côté extérieur de la lune', () => {
      // A moon on the pole of the view (centre straight above the planet) cannot show the planet at the lower right at a fixed distance
      // without the pitch bound; whichever pose results, it is either within 0,05 of the target or on the outer side (planet behind the moon).
      for (const l of lunes()) {
        const o = poseLune(l.centre, l.rayon);
        const cam = camera(o);
        const m = [-cam.position[0], -cam.position[1], -cam.position[2]];
        const z = m[0]! * cam.avant[0] + m[1]! * cam.avant[1] + m[2]! * cam.avant[2];
        const x = (m[0]! * cam.droite[0] + m[1]! * cam.droite[1] + m[2]! * cam.droite[2]) / (z * tan * (4 / 3));
        const y = (m[0]! * cam.haut[0] + m[1]! * cam.haut[1] + m[2]! * cam.haut[2]) / (z * tan);
        const a = norme(l.centre);
        const dehors = Math.abs(o.lacet - Math.atan2(l.centre[0] / a, l.centre[2] / a)) < 1e-9;
        assert.ok(Math.hypot(x - 0.5, y + 0.5) <= 0.05 + 1e-9 || dehors, `${l.titre}: planète en (${x.toFixed(2)}, ${y.toFixed(2)}), ni cible atteinte ni côté extérieur`);
      }
    });
  });
});

describe('la scène d’une lune et la distance de la planète (AD-vue3d-lunes-2, 4)', () => {
  const c30 = Math.cos(Math.PI / 6), s30 = Math.sin(Math.PI / 6);
  const p = (anneau: Parametres3D['anneau'] = null): Parametres3D => ({
    cote: 16, r: [[1, 0, 0], [0, c30, -s30], [0, s30, c30]], lumiere: { dir: [1, 0, 0], couleur: [1, 1, 1] }, ambiant: 0.03, enveloppe: 0,
    ciel: [1, 1, 1], brume: null, halo: null, anneau,
  });
  const lune = (rang: number, heure = 0, taille = 0.2) => ({ entree: `{"rang":${rang}}`, rang, heure, taille });
  const dist = (l: { centre: number[] }) => Math.hypot(l.centre[0]!, l.centre[1]!, l.centre[2]!);
  const rang5 = (heure: (i: number) => number) => [1, 2, 3, 4, 5].map((r, i) => lune(r, heure(i)));

  test('5 places, indice 4 : la 5e est le corps, les quatre autres aux mêmes centres, la plus proche d’abord', () => {
    const places = placerLunes(p(), 1, rang5((i) => i * 2));
    const s = lunesDeScene(places, 4);
    assert.equal(s.corps, places[4]);
    assert.equal(s.autres.length, 4);
    s.autres.forEach((x, i) => assert.deepEqual(x.centre, places[i]!.centre));
  });
  test('l’indice du milieu : le corps n’est pas dans les autres, les autres restent triées par distance', () => {
    const places = placerLunes(p(), 1, rang5((i) => i));
    const s = lunesDeScene(places, 1);
    assert.equal(s.corps, places[1]);
    assert.ok(!s.autres.includes(places[1]!));
    assert.equal(s.autres.length, 4);
    const d = s.autres.map(dist);
    assert.deepEqual([...d].sort((x, y) => x - y), d);
  });
  test('une lune seule : pas d’autre', () => {
    assert.deepEqual(lunesDeScene(placerLunes(p(), 1, [lune(1)]), 0).autres, []);
  });
  test('30 places, indice 29 : la 30e est le corps, les autres sont les 23 plus proches', () => {
    const places = placerLunes(p(), 1, Array.from({ length: 30 }, (_, i) => lune(i + 1, i % 12)));
    const s = lunesDeScene(places, 29);
    assert.equal(s.corps, places[29]);
    assert.equal(s.autres.length, 23);
    s.autres.forEach((x, i) => assert.equal(x, places[i]));
    // and for the 1st of 30: still 23, the nearest of the rest
    const t = lunesDeScene(places, 0);
    assert.equal(t.autres.length, 23);
    assert.equal(t.autres[0], places[1]);
  });

  test('DISTANCE_MAX garde la valeur de main (54,34), et vaut le maximum pour 4 lunes ou moins', () => {
    assert.ok(Math.abs(DISTANCE_MAX - 54.33999094715639) < 1e-9);
    for (const anneau of [null, { ri: 1.3, ro: 3.5, opacite: 0.8 }]) {
      const places = placerLunes(p(anneau), 1, [1, 2, 3, 4].map((r) => lune(r)));
      assert.equal(distanceMaxPlanete(places), DISTANCE_MAX);
    }
    assert.equal(distanceMaxPlanete([]), DISTANCE_MAX);
  });
  test('5 lunes, sans anneau ou annelée (ro 3,5) : à distanceMaxPlanete, chaque disque se projette dans le cadre 4/3', () => {
    const t = Math.tan(CHAMP / 2);
    for (const anneau of [null, { ri: 1.3, ro: 3.5, opacite: 0.8 }]) {
      for (const taille of [0.2, 0.0001]) {
        for (const decalage of [0, 5]) {
          const places = placerLunes(p(anneau), 1, rang5((i) => i * 5 + decalage).map((l) => ({ ...l, taille })));
          const d = distanceMaxPlanete(places);
          assert.ok(d > DISTANCE_MAX, `ro ${anneau?.ro} : ${d}`);
          for (let lacet = 0; lacet < 2 * Math.PI - 1e-9; lacet += Math.PI / 12) {
            for (let deg = -85; deg <= 85; deg += 5) {
              const cam = camera({ lacet, tangage: (deg * Math.PI) / 180, distance: d });
              for (const x of places) {
                const v = x.centre.map((c, k) => c - cam.position[k]!);
                const z = v[0]! * cam.avant[0] + v[1]! * cam.avant[1] + v[2]! * cam.avant[2];
                const nx = (v[0]! * cam.droite[0] + v[1]! * cam.droite[1] + v[2]! * cam.droite[2]) / (z * t * (4 / 3));
                const ny = (v[0]! * cam.haut[0] + v[1]! * cam.haut[1] + v[2]! * cam.haut[2]) / (z * t);
                const r = x.rayon / (z * t);
                assert.ok(z > 0, 'derrière la caméra');
                assert.ok(Math.abs(ny) + r <= 1 + 1e-9, `vertical ro ${anneau?.ro} lacet ${lacet} tangage ${deg} : ${ny} ± ${r}`);
                assert.ok(Math.abs(nx) + r / (4 / 3) <= 1 + 1e-9, `horizontal ro ${anneau?.ro} lacet ${lacet} tangage ${deg} : ${nx}`);
              }
            }
          }
        }
      }
    }
  });
  test('approcher d’une orbite portant max s’arrête à max, et sans max à DISTANCE_MAX', () => {
    const places = placerLunes(p(), 1, rang5((i) => i));
    const max = distanceMaxPlanete(places);
    assert.ok(max > DISTANCE_MAX);
    assert.equal(approcher({ lacet: 0, tangage: 0, distance: 5, max }, 0.0001).distance, max);
    assert.equal(approcher({ lacet: 0, tangage: 0, distance: 5 }, 0.0001).distance, DISTANCE_MAX);
    assert.equal(approcher({ lacet: 0, tangage: 0, distance: 5, max }, 2).distance, 2.5);
  });
});

describe('la source du shader de la scène (AD-vue3d-lunes-1)', () => {
  const source = SCENE.replace(/\/\/[^\n]*/g, '');
  const taille: Record<string, number> = { vec4: 1, vec3: 1, vec2: 1, float: 1, int: 1, mat3: 3 };
  const declarations = [...source.matchAll(/^\s*uniform\s+(\w+)\s+([^;]+);/gm)].flatMap((m) =>
    m[2]!.split(',').map((n) => ({ type: m[1]!, nom: n.trim().replace(/\[.*$/, ''), n: Number(n.match(/\[(\d+)\]/)?.[1] ?? 1) })));

  test('les tableaux de lunes ont la taille LUNES_MAX', () => {
    for (const nom of ['u_lune', 'u_lr', 'u_lreg']) {
      const d = declarations.find((x) => x.nom === nom);
      assert.ok(d, nom);
      assert.equal(d.n, 24, nom);
    }
  });
  test('au plus 224 vecteurs d’uniformes et 16 échantillonneurs', () => {
    assert.ok(declarations.length > 20);
    let vecteurs = 0, echantillonneurs = 0;
    for (const d of declarations) {
      if (d.type.startsWith('sampler')) { echantillonneurs += d.n; vecteurs += d.n; } else vecteurs += (taille[d.type] ?? 1000) * d.n;
    }
    assert.ok(vecteurs <= 224, `${vecteurs} vecteurs`);
    assert.ok(echantillonneurs <= 16, `${echantillonneurs} échantillonneurs`);
  });
  test('les anciens échantillonneurs de lunes ont disparu', () => {
    assert.ok(!SCENE.includes('u_lsol0'));
    assert.ok(!SCENE.includes('u_lrel0'));
  });
});
