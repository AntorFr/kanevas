// Written from the exit criterion of kanevas-carte-rendu-apercus-galaxie-panneau (E-21), on literal values.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { joursDeRoute, lieuxNotables, typeDeRouteEnMots, zonesDeHexagone } from './panneau-logique.ts';

describe('joursDeRoute : longueur ÷ moteur + 1 au moteur 2', () => {
  it('3 cases → 2,5 jours ; 7 → 4,5 ; 4 → 3 ; 1 → 1,5 jour ; 2 → 2 jours', () => {
    assert.equal(joursDeRoute(3), '2,5 jours');
    assert.equal(joursDeRoute(7), '4,5 jours');
    assert.equal(joursDeRoute(4), '3 jours');
    assert.equal(joursDeRoute(1), '1,5 jour');
    assert.equal(joursDeRoute(2), '2 jours');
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

describe('lieuxNotables : 5 au plus puis « + n »', () => {
  const astre = (i: number, fiche: boolean) => ({ cle: `a${i}`, fiche: fiche ? { id: i, titre: `F${i}` } : null }) as never;
  it('ne garde que les astres à fiche', () => {
    const r = lieuxNotables([astre(1, true), astre(2, false), astre(3, true)]);
    assert.deepEqual(r.lieux.map((a: { cle: string }) => a.cle), ['a1', 'a3']);
    assert.equal(r.reste, 0);
  });
  it('8 fiches : 5 et reste 3 ; exactement 5 : reste 0 ; aucun : vide', () => {
    const huit = Array.from({ length: 8 }, (_, i) => astre(i, true));
    assert.deepEqual([lieuxNotables(huit).lieux.length, lieuxNotables(huit).reste], [5, 3]);
    assert.equal(lieuxNotables(huit.slice(0, 5)).reste, 0);
    assert.deepEqual(lieuxNotables([]), { lieux: [], reste: 0 });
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
