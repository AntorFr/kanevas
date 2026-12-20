// Pure test of the left-view key (AD-apercus-1, B-119), written from the exit criterion: written then read gives the same view and
// is erased; a 13 h key or another galaxy's key is ignored; a refusing sessionStorage falls back on « no key ».
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DUREE_VUE_RETOUR_MS, cleVueRetour, ecrireVueRetour, effacerVueRetour, lireVueRetour, reprendreVueRetour } from './vue-retour.ts';

const memoire = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } };
};
const VUE = { q: -12, r: 7, zoom: 2.5, selection: { k: 'systeme' as const, cle: 'vael' }, quitte: { cle: 'vael', nom: 'Vael', q: 3, r: -4 } };
const T0 = 1_700_000_000_000;
const H = 3_600_000;

describe('vue de retour de la galaxie (clé sessionStorage)', () => {
  it('la clé est kanevas.galaxie.<id>.vue', () => assert.equal(cleVueRetour(42), 'kanevas.galaxie.42.vue'));

  it('écrite puis lue : la même vue, une fois, puis effacée', () => {
    const s = memoire();
    assert.equal(ecrireVueRetour(s, 5, VUE, T0), true);
    assert.deepEqual(lireVueRetour(s, 5, T0 + 1000), VUE);
    assert.deepEqual(reprendreVueRetour(s, 5, T0 + 1000), VUE);
    assert.equal(s.m.size, 0);
    assert.equal(reprendreVueRetour(s, 5, T0 + 2000), null);
  });

  it('une sélection d’hexagone non défini et une sélection absente reviennent telles quelles', () => {
    const s = memoire();
    ecrireVueRetour(s, 5, { ...VUE, selection: { k: 'genere', q: 1, r: 2 } }, T0);
    assert.deepEqual(lireVueRetour(s, 5, T0)?.selection, { k: 'genere', q: 1, r: 2 });
    // The star's class comes back with it: the panel's glow keeps its colour on return from the system.
    ecrireVueRetour(s, 5, { ...VUE, selection: { k: 'genere', q: 1, r: 2, lettre: 'M' } }, T0);
    assert.deepEqual(lireVueRetour(s, 5, T0)?.selection, { k: 'genere', q: 1, r: 2, lettre: 'M' });
    ecrireVueRetour(s, 5, { ...VUE, selection: null }, T0);
    assert.equal(lireVueRetour(s, 5, T0)?.selection, null);
  });

  it('12 h moins une milliseconde : valable ; 12 h pile et 13 h : ignorée', () => {
    const s = memoire();
    ecrireVueRetour(s, 5, VUE, T0);
    assert.notEqual(lireVueRetour(s, 5, T0 + 12 * H - 1), null);
    assert.equal(DUREE_VUE_RETOUR_MS, 12 * H);
    assert.equal(lireVueRetour(s, 5, T0 + 12 * H), null);
    assert.equal(lireVueRetour(s, 5, T0 + 13 * H), null);
  });

  it('une horloge en arrière (clé datée du futur) est ignorée', () => {
    const s = memoire();
    ecrireVueRetour(s, 5, VUE, T0);
    assert.equal(lireVueRetour(s, 5, T0 - 1), null);
  });

  it('la clé d’une autre galaxie est ignorée, même recopiée sous la clé de celle-ci', () => {
    const s = memoire();
    ecrireVueRetour(s, 5, VUE, T0);
    assert.equal(lireVueRetour(s, 6, T0), null);
    s.m.set(cleVueRetour(6), s.m.get(cleVueRetour(5))!);
    assert.equal(lireVueRetour(s, 6, T0), null);
    assert.notEqual(lireVueRetour(s, 5, T0), null);
  });

  it('un contenu illisible ou incomplet vaut « sans clé »', () => {
    const s = memoire();
    const k = cleVueRetour(5);
    for (const brut of ['pas du json', 'null', '42', '{}', JSON.stringify({ galaxie: 5, ecrit: T0, q: 1, r: 1, zoom: 0, quitte: VUE.quitte }),
      JSON.stringify({ galaxie: 5, ecrit: T0, q: 'a', r: 1, zoom: 1, quitte: VUE.quitte }),
      JSON.stringify({ galaxie: 5, ecrit: T0, q: 1, r: 1, zoom: 1 })]) {
      s.m.set(k, brut);
      assert.equal(lireVueRetour(s, 5, T0), null, brut);
    }
  });

  it('une sélection corrompue est lue comme « aucune », la vue reste', () => {
    const s = memoire();
    ecrireVueRetour(s, 5, { ...VUE, selection: { k: 'systeme', cle: '' } }, T0);
    const v = lireVueRetour(s, 5, T0);
    assert.equal(v?.selection, null);
    assert.equal(v?.zoom, 2.5);
  });

  it('sessionStorage refusé (absent ou qui lève) : aucune écriture, aucune lecture, aucune exception', () => {
    assert.equal(ecrireVueRetour(null, 5, VUE, T0), false);
    assert.equal(lireVueRetour(null, 5, T0), null);
    const leve = { getItem: () => { throw new Error('refusé'); }, setItem: () => { throw new Error('quota'); }, removeItem: () => { throw new Error('refusé'); } };
    assert.equal(ecrireVueRetour(leve, 5, VUE, T0), false);
    assert.equal(lireVueRetour(leve, 5, T0), null);
    assert.doesNotThrow(() => effacerVueRetour(leve, 5));
    assert.doesNotThrow(() => effacerVueRetour(null, 5));
  });
});
