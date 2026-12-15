// The light of the portrait's disc when the interior holds no star sheet: the colour the map gives the system's star wins
// (retour verify E-21, Vael #3fc79a / Hesper #f2a33c).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lumiereDeEtoile, LUMIERE_DEFAUT } from './lumiere-corps.ts';

describe('lumiereDeEtoile sans astre étoile', () => {
  it('la couleur du système éclaire le disque, en minuscules', () => {
    assert.equal(lumiereDeEtoile(undefined, '#3FC79A'), '#3fc79a');
    assert.equal(lumiereDeEtoile(null, '#f2a33c'), '#f2a33c');
  });
  it('sans couleur valable : le crème par défaut', () => {
    assert.equal(lumiereDeEtoile(null, null), LUMIERE_DEFAUT);
    assert.equal(lumiereDeEtoile(null, 'rouge'), LUMIERE_DEFAUT);
    assert.equal(lumiereDeEtoile(null, '#abc'), LUMIERE_DEFAUT);
    assert.equal(lumiereDeEtoile(undefined), LUMIERE_DEFAUT);
  });
});
