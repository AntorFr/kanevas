// The zones' menu of the reference map (carte-allure, index.html `menuZones`): one box per zone over the three choices.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lireExceptionsZones, zonesAffichees } from './zones-affichage.ts';

const zones = [{ id: 1, cle: 'a', affichage_defaut: true }, { id: 2, cle: 'b', affichage_defaut: false }, { id: 3, cle: 'c' }];

describe('zonesAffichees, une case par zone', () => {
  it('une zone cochée à la main s’ajoute aux zones par défaut, une décochée en sort', () => {
    assert.deepEqual(zonesAffichees(zones, 'defaut', null, { b: true }), ['a', 'b', 'c']);
    assert.deepEqual(zonesAffichees(zones, 'defaut', null, { a: false }), ['c']);
  });
  it('les cases l’emportent sur « Tout » et « Rien », la zone choisie reste toujours', () => {
    assert.deepEqual(zonesAffichees(zones, 'toutes', null, { c: false }), ['a', 'b']);
    assert.deepEqual(zonesAffichees(zones, 'aucune', 'a', { b: true }), ['a', 'b']);
  });
  it('sans case, la règle des trois choix', () => {
    assert.deepEqual(zonesAffichees(zones, 'defaut'), ['a', 'c']);
    assert.deepEqual(zonesAffichees(zones, 'aucune'), []);
  });
});

describe('lireExceptionsZones', () => {
  it('garde les seules valeurs booléennes, rien d’un texte illisible', () => {
    assert.deepEqual(lireExceptionsZones('{"a":true,"b":false,"c":1}'), { a: true, b: false });
    assert.deepEqual(lireExceptionsZones('[true]'), {});
    assert.deepEqual(lireExceptionsZones('{'), {});
    assert.deepEqual(lireExceptionsZones(null), {});
  });
});
