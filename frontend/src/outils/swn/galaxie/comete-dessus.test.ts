// carte-allure (2026-12-17): the comet's top view placed as the reference places its comet picture (systeme.html `comete`).
// Written from the reference's drawing: every expected value is a literal of it.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TETE_COMETE, U_REF, aspectDessus, cleDessus, retourneVignette, vignetteComete } from './ciel-systeme.ts';
import { U } from './carte-geometrie.ts';

const proche = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const zoom1 = U_REF / U; // the reference's zoom 1

describe('vignetteComete : la taille de l’image de la comète vue de dessus', () => {
  it('au zoom 1 de la référence : 130 px de haut, × 1,35 de long au centre, × 0,55 au-delà de la transition', () => {
    const centre = vignetteComete(0, 12, zoom1), loin = vignetteComete(30, 12, zoom1);
    proche(centre.hauteur, 130); proche(centre.largeur, 130 * 1.35);
    proche(loin.hauteur, 130); proche(loin.largeur, 130 * 0.55);
  });
  it('dézoomée, elle garde 64 px de haut ; au zoom 6 de la référence, 130 × 6^0,7', () => {
    proche(vignetteComete(30, 12, zoom1 / 10).hauteur, 64);
    proche(vignetteComete(0, 0, zoom1 * 6).hauteur, 130 * Math.pow(6, 0.7), 1e-6);
  });
  it('la tête est à 10 % de la largeur, comme la vignette de la référence', () => {
    assert.equal(TETE_COMETE, 0.1);
  });
});

describe('retourneVignette : la poussière du côté de l’orbite déjà parcourue', () => {
  it('l’image plie la poussière vers −n pour une courbure positive : retournée quand la traîne est du côté +n', () => {
    assert.equal(retourneVignette(1, 0.4), true);
    assert.equal(retourneVignette(-1, 0.4), false);
  });
  it('une courbure négative la plie déjà vers +n : retournée quand la traîne est du côté −n', () => {
    assert.equal(retourneVignette(-1, -0.4), true);
    assert.equal(retourneVignette(1, -0.4), false);
  });
  it('sans courbure lue, comme la référence (`courbure ?? 1`) : celle d’une courbure positive', () => {
    assert.equal(retourneVignette(1, undefined), true);
    assert.equal(retourneVignette(1, 'beaucoup'), true);
    assert.equal(retourneVignette(-1, undefined), false);
  });
});

describe('aspectDessus et cleDessus : ce que la carte demande au cœur', () => {
  it('l’aspect de la comète, vu de dessus, sans rien perdre de ses réglages', () => {
    const a = JSON.parse(aspectDessus({ type: 'comete', taille: 1.2, aspect: { gaz: '#7fb8ff', courbure: 0.3 } }));
    assert.deepEqual(a, { type: 'comete', taille: 1.2, aspect: { gaz: '#7fb8ff', courbure: 0.3, vue: 'dessus' } });
  });
  it('une comète sans aspect est vue de dessus aussi', () => {
    assert.deepEqual(JSON.parse(aspectDessus({ type: 'comete', taille: 1, aspect: undefined as never })).aspect, { vue: 'dessus' });
  });
  it('l’image vue de dessus a sa propre clé, distincte de celle de l’astre', () => {
    assert.notEqual(cleDessus('comete-a'), 'comete-a');
    assert.equal(cleDessus('comete-a'), cleDessus('comete-a'));
  });
});
