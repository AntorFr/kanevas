import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { adresseAstre, astreDeLAdresse } from './adresse-astre.ts';

// B-119, P-29, AD-rendu-7: the address of a body, written from the exit criterion (literal expectations).
describe('adresse d’un astre', () => {
  it('nominal : l’adresse complète et la clé relue', () => {
    const a = adresseAstre(3, 7, -5, 2, 'clyra-ii', 'https://k.test');
    assert.equal(a, 'https://k.test/univers/3/outils/swn/galaxie/7/interieur/-5/2/astre/clyra-ii');
    assert.equal(astreDeLAdresse('/univers/3/outils/swn/galaxie/7/interieur/-5/2/astre/clyra-ii'), 'clyra-ii');
    assert.equal(astreDeLAdresse(a), 'clyra-ii');
  });
  it('sans origine : un chemin', () => {
    assert.equal(adresseAstre(3, 7, 0, 0, 'a'), '/univers/3/outils/swn/galaxie/7/interieur/0/0/astre/a');
  });
  it('un chemin sans /astre/ rend null', () => {
    assert.equal(astreDeLAdresse('/univers/3/outils/swn/galaxie/7/interieur/-5/2'), null);
    assert.equal(astreDeLAdresse('/univers/3/outils/swn/galaxie/7'), null);
    assert.equal(astreDeLAdresse(''), null);
  });
  it('une clé à espace ou à / fait l’aller-retour, encodée', () => {
    for (const [cle, enc] of [['mon astre', 'mon%20astre'], ['a/b', 'a%2Fb'], ['é?#%', '%C3%A9%3F%23%25']] as const) {
      const a = adresseAstre(1, 2, 3, 4, cle);
      assert.ok(a.endsWith(`/astre/${enc}`), a);
      assert.equal(astreDeLAdresse(a), cle);
    }
  });
  it('un % mal formé ne lève pas : null', () => {
    assert.equal(astreDeLAdresse('/x/astre/%E0%A4%A'), null);
  });
  it('la requête et l’ancre de l’adresse ne font pas partie de la clé', () => {
    assert.equal(astreDeLAdresse('/x/interieur/1/2/astre/clyra?mode=joueur'), 'clyra');
  });
});
