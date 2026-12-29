import assert from 'node:assert/strict';
import { test } from 'node:test';

import { deNom, titreDeFichier } from './nommer.js';

test('le nom d’un fichier se lit comme un titre, sans son extension', () => {
  assert.deepEqual(['relais-kestrel.png', 'Le quai 9.JPG', 'champ_d-epaves.webp', 'Tension', 'v1.2 du plan', '.png', '--.png'].map(titreDeFichier),
    ['Relais kestrel', 'Le quai 9', 'Champ d epaves', 'Tension', 'v1.2 du plan', '.png', '--']);
});

test('un nom après « de » : l’article se contracte, la voyelle s’élide', () => {
  assert.deepEqual(['Le Colibri', 'Les Vigies', 'La Mante', 'L’Alcyon', 'Ilse Varn', 'Émile', 'Léo', 'Lestat'].map(deNom),
    ['du Colibri', 'des Vigies', 'de La Mante', 'de L’Alcyon', 'd’Ilse Varn', 'd’Émile', 'de Léo', 'de Lestat']);
});
