// carte-allure: what a formation's photograph is taken as, and what the core receives for it. Expected values by hand.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { entreePhoto, familleDe, genrePhoto } from './illustration-formation.ts';
import type { FormationSysteme } from './types.ts';

const f = (forme: 'anneau' | 'nuage', parametres: Record<string, unknown> = {}, cle = 'f1'): FormationSysteme =>
  ({ cle, forme, nom: null, parametres, etoile_rang: 0 });

describe('la photo d’une formation', () => {
  test('sans `photo`, une ceinture est un champ de pierres, un nuage une nébuleuse, un nuage à lentille une anomalie', () => {
    assert.equal(genrePhoto(f('anneau', { de: 1, a: 2 })), 'asteroides');
    assert.equal(genrePhoto(f('nuage', { brume: '#b0507a' })), 'nebuleuse');
    assert.equal(genrePhoto(f('nuage', { lentille: { force: 1 } })), 'anomalie');
  });
  test('`photo.genre` de l’atlas l’emporte ; une valeur inconnue est ignorée', () => {
    assert.equal(genrePhoto(f('nuage', { photo: { genre: 'asteroides' } })), 'asteroides');
    assert.equal(genrePhoto(f('nuage', { photo: { genre: 'anomalie' } })), 'anomalie');
    assert.equal(genrePhoto(f('anneau', { photo: { genre: 'planete' } })), 'asteroides');
  });
  test('un nuage que l’atlas dit anomalie, sans lentille sur la carte, est nommé anomalie', () => {
    assert.equal(familleDe(f('nuage', { photo: { genre: 'anomalie' } })), 'anomalie');
    assert.equal(familleDe(f('nuage', { photo: { genre: 'nebuleuse' } })), 'nebuleuse');
    assert.equal(familleDe(f('anneau', { photo: { genre: 'anomalie' } })), 'ceinture');
  });
  test('le cœur reçoit la clé (la graine), le genre et les paramètres tels quels', () => {
    const p = { de: 1, a: 2, materiaux: [['roche', 1]], photo: { mode: 'champ' } };
    assert.deepEqual(JSON.parse(entreePhoto(f('anneau', p, 'ceinture-x'))), { cle: 'ceinture-x', genre: 'asteroides', parametres: p });
  });
});
