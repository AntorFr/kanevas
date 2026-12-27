// The pure parts of the drawn system map (`ciel-systeme.ts`): a body's size against the zoom, the starfield's tile, the
// rocks of a belt and the offset of the sky, with literal values.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CorpsPlace, Plan } from './carte-geometrie.ts';
import { rayonOrbite, U } from './carte-geometrie.ts';
import {
  COULEUR_CLASSE, decalageFond, dimensionsReference, ETOILES_FOND, haloEtoile, etoilesDuFond, gauss, loupe, RAYON_MIN_CORPS, RAYON_MIN_ETOILE, RAYON_MIN_LUNE,
  nuageDe, rayonEcran, rochersDeCeinture, tailleRoc, TUILE_FOND, UT, U_REF, zoomReference,
} from './ciel-systeme.ts';
import { rng } from './ciel-galaxie.ts';
import type { FormationSysteme } from './types.ts';

const plan: Plan = (r, h) => [r * Math.sin((h * Math.PI) / 6), -r * Math.cos((h * Math.PI) / 6)];
const corps = (cle: string, genre: CorpsPlace['genre'], taille: number, astreGenre = genre): CorpsPlace =>
  ({ cle, genre, nom: cle, x: 0, y: 0, astre: { cle, genre: astreGenre, type: 'tellurique', taille, orbite: 1, heure: 0, parent_cle: null, etoile_rang: 0 } } as unknown as CorpsPlace);

describe('taille d’un astre', () => {
  it('le zoom de référence : U × echelle / 260, soit 1 quand une orbite fait 260 px', () => {
    assert.equal(zoomReference(U_REF / U), 1);
    assert.equal(zoomReference(0), 0);
    assert.equal(UT, 130);
  });

  it('au zoom de référence 1, le rayon vaut taille × 130 ; il croît comme le zoom à la puissance 0,7', () => {
    assert.equal(rayonEcran(0.05, 0, U_REF / U), 6.5);
    const r1 = rayonEcran(0.1, 0, U_REF / U), r2 = rayonEcran(0.1, 0, (2 * U_REF) / U);
    assert.ok(Math.abs(r2 / r1 - Math.pow(2, 0.7)) < 1e-9);
    assert.ok(Math.abs(loupe(2) - Math.pow(2, 0.7)) < 1e-12);
  });

  it('un plancher par famille : étoile 9, planète 6, lune 3 ; une taille absente prend le plancher', () => {
    const d = dimensionsReference([corps('e', 'etoile', 0.001), corps('p', 'planete', 0.001), corps('l', 'lune', 0.001), corps('x', 'planete', Number.NaN)], 1, 0.5);
    assert.equal(d.get('e')!.rayon, RAYON_MIN_ETOILE);
    assert.equal(d.get('p')!.rayon, RAYON_MIN_CORPS);
    assert.equal(d.get('l')!.rayon, RAYON_MIN_LUNE);
    assert.equal(d.get('x')!.rayon, RAYON_MIN_CORPS);
  });

  it('le côté du dessin : 2 × rayon / fraction (0,4 pour une étoile, 0,78 pour une planète)', () => {
    const d = dimensionsReference([corps('e', 'etoile', 0.2), corps('p', 'planete', 0.2)], 1, U_REF / U);
    assert.ok(Math.abs(d.get('e')!.rayon - 26) < 1e-9);
    assert.ok(Math.abs(d.get('e')!.cote - 130) < 1e-9);
    assert.ok(Math.abs(d.get('p')!.cote - (2 * 26) / 0.78) < 1e-9);
  });

  it('une lune ne dépend plus du rayon de sa planète (pas de quart imposé)', () => {
    const d = dimensionsReference([corps('p', 'planete', 0.01), corps('l', 'lune', 0.1)], 1, U_REF / U);
    assert.ok(Math.abs(d.get('l')!.rayon - 13) < 1e-9);
  });

  it('un rocher se dessine à s × loupe × 0,8 pixels', () => {
    assert.ok(Math.abs(tailleRoc(2, U_REF / U) - 1.6) < 1e-12);
  });
});

describe('fond étoilé', () => {
  it('900 étoiles dans une tuile de 1024 px, toujours les mêmes', () => {
    const a = etoilesDuFond(), b = etoilesDuFond();
    assert.equal(a.length, ETOILES_FOND);
    assert.deepEqual(a, b);
    assert.ok(a.every((e) => e.x >= 0 && e.x < TUILE_FOND && e.y >= 0 && e.y < TUILE_FOND));
  });

  it('les petites sont pâles et de 0,6 px ; les grandes (environ 12 %) ont la couleur d’une classe et 1,1 à 1,8 px', () => {
    const e = etoilesDuFond(), grandes = e.filter((x) => x.r > 0.6);
    assert.ok(e.filter((x) => x.r === 0.6).every((x) => x.couleur === '230,230,240'));
    assert.ok(grandes.length > 0.08 * ETOILES_FOND && grandes.length < 0.16 * ETOILES_FOND);
    assert.ok(grandes.every((x) => x.r >= 1.1 && x.r <= 1.8 && x.couleur !== '230,230,240'));
  });

  it('le fond suit le déplacement à 0,15, modulo la tuile', () => {
    assert.deepEqual(decalageFond([100, -200]), [15, -30]);
    assert.deepEqual(decalageFond([10240, 0]), [512, 0]);
  });
});

describe('ceinture', () => {
  const ceinture = (parametres: Record<string, unknown>, cle = 'ceinture-a'): FormationSysteme =>
    ({ cle, forme: 'anneau', nom: null, parametres, etoile_rang: 0 });

  it('le nombre de rochers : 600 × (rayon du milieu / U) × largeur / 0,3 × rochers', () => {
    const f = ceinture({ de: 2.5, a: 3.1, rochers: 1 });
    const r = rochersDeCeinture(f, plan);
    assert.equal(r.length, Math.round(600 * (rayonOrbite(2.8) / U) * 0.6 / 0.3));
    assert.equal(rochersDeCeinture(ceinture({ de: 2.5, a: 3.1, rochers: 0.5 }), plan).length, Math.round(600 * (rayonOrbite(2.8) / U) * 0.6 / 0.3 * 0.5));
  });

  it('les mêmes rochers pour la même clé, d’autres pour une autre clé', () => {
    const f = ceinture({ de: 2, a: 2.4 });
    assert.deepEqual(rochersDeCeinture(f, plan), rochersDeCeinture(f, plan));
    assert.notDeepEqual(rochersDeCeinture(f, plan).slice(0, 5), rochersDeCeinture({ ...f, cle: 'autre' }, plan).slice(0, 5));
  });

  it('les rochers restent près de l’anneau et leur taille va de 0,6 à 6,6', () => {
    const r = rochersDeCeinture(ceinture({ de: 2, a: 3, materiaux: [['glace', 1]] }), plan);
    const d = r.map((o) => Math.hypot(o.x, o.y));
    const dans = d.filter((x) => x > rayonOrbite(1.5) && x < rayonOrbite(3.5)).length;
    assert.ok(dans / r.length > 0.97);
    assert.ok(r.every((o) => o.s >= 0.6 && o.s <= 6.6 && o.mat === 'glace'));
  });

  it('une ceinture sans largeur n’a aucun rocher', () => {
    assert.equal(rochersDeCeinture(ceinture({ de: 2, a: 2 }), plan).length, 0);
  });
});

describe('ceinture : les matériaux et un nombre de rochers hors de l’ordinaire', () => {
  const ceinture = (parametres: Record<string, unknown>): FormationSysteme =>
    ({ cle: 'ceinture-m', forme: 'anneau', nom: null, parametres: { de: 2, a: 3, ...parametres }, etoile_rang: 0 });

  it('seuls les matériaux de la liste qui ont un poids, tous ceux-là tirés', () => {
    const r = rochersDeCeinture(ceinture({ materiaux: [['roche', 1], ['glace', 0], ['metal', 3], ['debris', -2]] }), plan);
    assert.deepEqual([...new Set(r.map((o) => o.mat))].sort(), ['metal', 'roche']);
    assert.ok(r.filter((o) => o.mat === 'metal').length > r.filter((o) => o.mat === 'roche').length, 'le plus lourd est le plus fréquent');
  });

  it('une liste absente ou inutilisable : de la roche', () => {
    for (const p of [{}, { materiaux: [] }, { materiaux: 'x' }, { materiaux: [['glace', 0]] }, { materiaux: [[1, 2]] }]) {
      const r = rochersDeCeinture(ceinture(p), plan);
      assert.ok(r.length > 0 && r.every((o) => o.mat === 'roche'), JSON.stringify(p));
    }
  });

  it('un nombre de rochers négatif : aucun rocher, comme 0', () => {
    for (const rochers of [0, -3]) assert.deepEqual(rochersDeCeinture(ceinture({ rochers }), plan), []);
  });
});

describe('gauss', () => {
  it('centré sur 0 et d’écart type proche de 1', () => {
    const g = gauss(rng(3)), v = Array.from({ length: 4000 }, g);
    const m = v.reduce((a, b) => a + b, 0) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);
    assert.ok(Math.abs(m) < 0.06);
    assert.ok(Math.abs(sd - 1) < 0.06);
  });
});

describe('halo d’une étoile, comme la carte de référence (carte-allure)', () => {
  it('une naine rouge a un halo rouge-orangé, de 0,6 à 3,2 fois son rayon, à 38 % au départ', () => {
    const h = haloEtoile({ type: 'naine_rouge', aspect: {} }, 10, '#ffffff');
    assert.deepEqual(h, { couleur: '#ff5a2a', de: 6, a: 32, alpha: 0.38 });
  });
  it('la couleur posée sur l’étoile passe devant celle de sa classe ; un type inconnu prend la lumière de l’étoile', () => {
    assert.equal(haloEtoile({ type: 'naine_rouge', aspect: { couleur: '#12AB34' } }, 10, '#ffffff').couleur, '#12ab34');
    assert.equal(haloEtoile({ type: 'inconnue', aspect: {} }, 10, '#abcdef').couleur, '#abcdef');
  });
  it('chaque classe d’étoile a sa couleur', () => {
    for (const t of ['naine_rouge', 'orange', 'jaune_orange', 'jaune', 'jaune_vert', 'blanche', 'naine_blanche', 'geante_rouge', 'geante_bleue'])
      assert.match(COULEUR_CLASSE[t] ?? '', /^#[0-9a-f]{6}$/, t);
  });
});

// Restored from ciel-ensemble-besoin.test.ts and ciel-fonctions-revue.test.ts (v0.64.0, « les astéroïdes d'un nuage »), on the cloud of
// carte-allure: no rock without `rochers`, the same ones for the same key and other ones for another key, only the cloud's materials.
describe('nuage', () => {
  const nuage = (parametres: Record<string, unknown>, cle = 'nuage-a'): FormationSysteme =>
    ({ cle, forme: 'nuage', nom: null, parametres, etoile_rang: 0 });
  const rochers = (f: FormationSysteme) => nuageDe(f, plan).rocs;

  it('sans rochers, ni rocher ni poussière ; leur nombre croît avec `rochers`', () => {
    const vide = nuageDe(nuage({ orbite: 5, heure: 4, rochers: 0 }), plan);
    assert.deepEqual([vide.rocs.length, vide.poussiere.length], [0, 0]);
    const peu = rochers(nuage({ orbite: 5, heure: 4, rochers: 0.4 }, 'n1')), beaucoup = rochers(nuage({ orbite: 5, heure: 4, rochers: 0.8 }, 'n1'));
    assert.ok(peu.length > 0 && beaucoup.length > peu.length, `${peu.length} puis ${beaucoup.length}`);
  });
  it('les mêmes rochers pour la même clé et les mêmes réglages, d’autres pour une autre clé', () => {
    const f = nuage({ orbite: 5, heure: 4, rochers: 0.8 });
    assert.deepEqual(rochers(f), rochers(f));
    assert.notDeepEqual(rochers(nuage({ orbite: 5, heure: 4, rochers: 0.8 }, 'nuage-b')).slice(0, 5), rochers(f).slice(0, 5));
  });
  it('seuls les matériaux du nuage sont dessinés, les deux quand la liste en porte deux ; par défaut la roche', () => {
    const mats = new Set(rochers(nuage({ orbite: 5, heure: 4, rochers: 0.8, materiaux: [['roche', 3], ['glace', 1]] }, 'n2')).map((r) => r.mat));
    assert.deepEqual([...mats].sort(), ['glace', 'roche']);
    const defaut = new Set(rochers(nuage({ orbite: 5, heure: 4, rochers: 0.8 }, 'n3')).map((r) => r.mat));
    assert.deepEqual([...defaut], ['roche']);
  });
  it('un nuage à plusieurs centres a plus de rochers qu’un centre seul de même rayon', () => {
    const un = rochers(nuage({ centres: [[4, 2, 1]], rochers: 0.8 }, 'n4')).length, deux = rochers(nuage({ centres: [[4, 2, 1], [6, 5, 1]], rochers: 0.8 }, 'n4')).length;
    assert.ok(deux > un, `${un} puis ${deux}`);
  });
});
