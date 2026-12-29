import assert from 'node:assert/strict';
import { test } from 'node:test';

import { deNom } from './dire-nom.js';

test('un nom après « de » : l’article se contracte, la voyelle s’élide', () => {
  assert.deepEqual(['Le Colibri', 'Les Vigies', 'La Mante', 'L’Alcyon', 'Ilse Varn', 'Émile', 'Léo', 'Lestat'].map(deNom),
    ['du Colibri', 'des Vigies', 'de La Mante', 'de L’Alcyon', 'd’Ilse Varn', 'd’Émile', 'de Léo', 'de Lestat']);
});
