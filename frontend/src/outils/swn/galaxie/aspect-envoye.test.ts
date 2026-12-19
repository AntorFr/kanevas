// kanevas-element-modifier-aspect-formulaire (AD-modifier-aspect-1): the aspect a « Modifier… » sends. Expected values are written by hand.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aspectEnvoye } from './aspect-envoye.ts';

const lu = { icone: 'amas', couleur: 'accent', materiaux: [['glace', 3], ['roche', 1]] as [string, number][], photo: { genre: 'asteroides', nombre: 40 } };

test('un champ (amas) renvoie ses matières et sa photo, identiques, avec l’icône et la couleur choisies', () => {
  assert.deepEqual(aspectEnvoye(lu, 'amas', 'epave', 'ambre'), { icone: 'epave', couleur: 'ambre', materiaux: [['glace', 3], ['roche', 1]], photo: { genre: 'asteroides', nombre: 40 } });
});

test('tout autre genre ne renvoie que l’icône et la couleur', () => {
  for (const g of ['vaisseau', 'ville', 'station', 'base', 'autre']) assert.deepEqual(aspectEnvoye(lu, g, 'ville', 'ambre'), { icone: 'ville', couleur: 'ambre' }, g);
});

test('un aspect lu sans matières ni photo : amas ne rend que l’icône et la couleur, sans clé vide', () => {
  const r = aspectEnvoye({ icone: 'amas', couleur: 'accent' }, 'amas', 'amas', 'accent');
  assert.deepEqual(r, { icone: 'amas', couleur: 'accent' });
  assert.deepEqual(Object.keys(r).sort(), ['couleur', 'icone']);
  // only one of the two present: only that one comes back
  assert.deepEqual(aspectEnvoye({ icone: 'amas', couleur: 'accent', photo: {} }, 'amas', 'amas', 'accent'), { icone: 'amas', couleur: 'accent', photo: {} });
});

test('sans aspect lu (« Ajouter ») : l’icône et la couleur seules, même pour amas', () => {
  assert.deepEqual(aspectEnvoye(undefined, 'amas', 'amas', 'accent'), { icone: 'amas', couleur: 'accent' });
  assert.deepEqual(aspectEnvoye(undefined, 'vaisseau', 'vaisseau', 'accent'), { icone: 'vaisseau', couleur: 'accent' });
});
