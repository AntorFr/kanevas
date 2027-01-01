import assert from 'node:assert/strict';
import { test } from 'node:test';

// Le même document dans l’app et sur le site : sous `carte` dans la part du paquet, seul à son adresse.
import { CARTE_EXEMPLE } from '../../../../../../src/outils/swn/carte/exemples/carte-exemple';
import { carteDeLaPart } from './donnees';

test('la carte se lit dans la part du paquet et dans la réponse du site', () => {
  const brute = JSON.parse(JSON.stringify(CARTE_EXEMPLE)) as unknown;
  assert.deepEqual(carteDeLaPart({ source: 'paquet', part: { pj: {}, carte: brute } }), CARTE_EXEMPLE);
  assert.deepEqual(carteDeLaPart({ source: 'site', part: brute }), CARTE_EXEMPLE);
});

test('un paquet fait sans la carte, ou dans une autre forme : rien, et non une erreur', () => {
  for (const part of [{}, null, { carte: null }, { carte: { format: 2, galaxies: [] } }, CARTE_EXEMPLE]) assert.equal(carteDeLaPart({ source: 'paquet', part }), null);
  for (const part of [null, {}, { carte: CARTE_EXEMPLE }]) assert.equal(carteDeLaPart({ source: 'site', part }), null);
});
