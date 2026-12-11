// Étoile disparue (B-122, E-23): the list line and the light cast on bodies, from the criterion with literal values.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { etoileDe } from './lumiere-corps.ts';
import { estDisparue, typeAstre } from './systeme-libelles.ts';
import type { AstreSysteme } from './types.ts';

const astre = (cle: string, o: Partial<AstreSysteme> = {}): AstreSysteme => ({
  cle, genre: 'planete', parent_cle: null, etoile_rang: 0, type: 'tellurique', nom: cle, orbite: 2, heure: 3, taille: 0.1, ...o,
});
const etoile = (cle: string, rang: number, o: Partial<AstreSysteme> = {}) => astre(cle, { genre: 'etoile', type: 'jaune', orbite: null, etoile_rang: rang, ...o });

describe('ligne de liste d’une étoile disparue', () => {
  it('« Étoile disparue · <classe> », l’ordinaire de même classe garde « Étoile <classe> »', () => {
    assert.equal(typeAstre(etoile('s', 0, { aspect: { disparue: true } })), 'Étoile disparue · jaune');
    assert.equal(typeAstre(etoile('s', 0)), 'Étoile jaune');
    assert.equal(typeAstre(etoile('s', 0, { type: 'naine_rouge', aspect: { disparue: true } })), 'Étoile disparue · naine rouge');
  });
  it('une compagne disparue perd « Compagne » ; une compagne ordinaire le garde', () => {
    assert.equal(typeAstre(etoile('c', 1, { aspect: { disparue: true } })), 'Étoile disparue · jaune');
    assert.equal(typeAstre(etoile('c', 1)), 'Compagne · Étoile jaune');
  });
  it('disparue: false ou absente ou non booléenne : étoile ordinaire', () => {
    for (const aspect of [{ disparue: false }, {}, { disparue: 'true' }, { disparue: 1 }, undefined]) {
      assert.equal(typeAstre(etoile('s', 0, { aspect })), 'Étoile jaune');
      assert.equal(estDisparue(etoile('s', 0, { aspect })), false);
    }
  });
  it('seule une étoile peut être disparue : une planète portant la clé garde sa ligne', () => {
    assert.equal(typeAstre(astre('p', { aspect: { disparue: true } })), 'Tellurique');
    assert.equal(estDisparue(astre('p', { aspect: { disparue: true } })), false);
  });
  it('classe inconnue : texte brut, jamais « undefined »', () => {
    assert.equal(typeAstre(etoile('s', 0, { type: 'quasi_etoile', aspect: { disparue: true } })), 'Étoile disparue · quasi etoile');
  });
});

describe('lumière portée par une étoile disparue', () => {
  it('les corps d’une étoile disparue n’ont pas d’étoile ; ceux d’une ordinaire, si', () => {
    const s0 = etoile('s0', 0, { aspect: { disparue: true } });
    const s1 = etoile('s1', 1);
    const p0 = astre('p0', { etoile_rang: 0 });
    const l0 = astre('l0', { genre: 'lune', parent_cle: 'p0', etoile_rang: 0 });
    const p1 = astre('p1', { etoile_rang: 1 });
    const tous = [s0, s1, p0, l0, p1];
    assert.equal(etoileDe(p0, tous), null);
    assert.equal(etoileDe(l0, tous), null);
    assert.equal(etoileDe(p1, tous)?.cle, 's1');
  });
  it('compagne disparue : seuls ses corps sont dans l’ombre', () => {
    const s0 = etoile('s0', 0);
    const s1 = etoile('s1', 1, { aspect: { disparue: true } });
    const p0 = astre('p0', { etoile_rang: 0 });
    const p1 = astre('p1', { etoile_rang: 1 });
    assert.equal(etoileDe(p0, [s0, s1, p0, p1])?.cle, 's0');
    assert.equal(etoileDe(p1, [s0, s1, p0, p1]), null);
  });
});
