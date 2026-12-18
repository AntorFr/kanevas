// Written from the exit criterion of kanevas-carte-rendu-apercus-galaxie-panneau (E-21), on literal values.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { joursSpike, lieuxDuSysteme, typeDeRouteEnMots, zonesDeHexagone } from './panneau-logique.ts';

describe('joursSpike : cases ÷ moteur + 1, « × » au-delà de 5 + 5 × moteur (amended by carte-allure)', () => {
  it('3 cases → 4 j · 2,5 j · 2 j ; 7 → 8 j · 4,5 j · 3,3 j', () => {
    assert.deepEqual([1, 2, 3].map((n) => joursSpike(3, n)), ['4 j', '2,5 j', '2 j']);
    assert.deepEqual([1, 2, 3].map((n) => joursSpike(7, n)), ['8 j', '4,5 j', '3,3 j']);
  });
  it('hors de portée : 11 cases au moteur 1, 16 au moteur 2, 21 au moteur 3 ; la limite elle-même est encore à portée', () => {
    assert.equal(joursSpike(10, 1), '11 j');
    assert.equal(joursSpike(11, 1), '×');
    assert.equal(joursSpike(15, 2), '8,5 j');
    assert.equal(joursSpike(16, 2), '×');
    assert.equal(joursSpike(21, 3), '×');
  });
});

describe('typeDeRouteEnMots', () => {
  it('écrit toujours le mot ; sans type : « Sans type »', () => {
    assert.deepEqual(typeDeRouteEnMots('pirate'), { famille: 'pirate', mot: 'pirate' });
    assert.deepEqual(typeDeRouteEnMots('  Voie   privée '), { famille: 'autre', mot: 'Voie privée' });
    assert.deepEqual(typeDeRouteEnMots(null), { famille: 'autre', mot: 'Sans type' });
    assert.deepEqual(typeDeRouteEnMots(undefined), { famille: 'autre', mot: 'Sans type' });
    assert.equal(typeDeRouteEnMots('public').famille, 'public');
    assert.equal(typeDeRouteEnMots('Privée').famille, 'private');
  });
});

describe('lieuxDuSysteme : les astres à fiche, puis les éléments à fiche, avec le mot de leur genre', () => {
  const fiche = (i: number) => ({ id: i, titre: `F${i}` });
  it('garde l’ordre de la lecture et nomme le genre', () => {
    const l = lieuxDuSysteme({
      astres: [{ cle: 'a', genre: 'planete', fiche: fiche(1) }, { cle: 'b', genre: 'lune', fiche: null }, { cle: 'c', genre: 'lune', fiche: fiche(3) }] as never,
      elements: [{ cle: 'e', genre: 'station', fiche: fiche(4) }, { cle: 'f', genre: 'ville' }] as never,
    });
    assert.deepEqual(l.map((x) => [x.cle, x.fiche.titre, x.type]), [['a', 'F1', 'Planète'], ['c', 'F3', 'Lune'], ['e', 'F4', 'Station']]);
  });
  it('aucune lecture, ou rien à fiche : vide', () => {
    assert.deepEqual(lieuxDuSysteme(null), []);
    assert.deepEqual(lieuxDuSysteme({ astres: [{ cle: 'a', genre: 'planete', fiche: null }] as never }), []);
  });
});

describe('zonesDeHexagone', () => {
  const carre = [[0, 0], [10, 0], [10, 10], [0, 10]] as [number, number][];
  it('nomme les zones qui contiennent l’hexagone, dans l’ordre donné, et aucune sinon', () => {
    const zs = [{ nom: 'Nord', contour: carre }, { nom: 'Loin', contour: [[50, 50], [60, 50], [60, 60]] as [number, number][] }, { nom: 'Centre', contour: carre }];
    assert.deepEqual(zonesDeHexagone(5, 5, zs), ['Nord', 'Centre']);
    assert.deepEqual(zonesDeHexagone(30, 30, zs), []);
  });
  it('des plages [r, q0, q1] priment sur le contour', () => {
    const z = [{ nom: 'P', contour: carre, plages: [[3, 2, 4]] as [number, number, number][] }];
    assert.deepEqual(zonesDeHexagone(3, 3, z), ['P']);
    assert.deepEqual(zonesDeHexagone(5, 5, z), []);
  });
});
