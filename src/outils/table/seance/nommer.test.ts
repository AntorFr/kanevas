import assert from 'node:assert/strict';
import { test } from 'node:test';

import { aNom, deNom, nomDeCle, titreDeFichier } from './nommer.js';

test('le nom d’un fichier se lit comme un titre, sans son extension', () => {
  assert.deepEqual(['relais-kestrel.png', 'Le quai 9.JPG', 'champ_d-epaves.webp', 'Tension', 'v1.2 du plan', '.png', '--.png'].map(titreDeFichier),
    ['Relais kestrel', 'Le quai 9', 'Champ d’epaves', 'Tension', 'v1.2 du plan', '.png', '--']);
});

test('un nom après « de » : l’article se contracte, la voyelle s’élide', () => {
  assert.deepEqual(['Le Colibri', 'Les Vigies', 'La Mante', 'L’Alcyon', 'Ilse Varn', 'Émile', 'Léo', 'Lestat'].map(deNom),
    ['du Colibri', 'des Vigies', 'de La Mante', 'de L’Alcyon', 'd’Ilse Varn', 'd’Émile', 'de Léo', 'de Lestat']);
});

test('une clé ou un nom de fichier retrouve son apostrophe, et rien d’autre n’en prend une', () => {
  assert.deepEqual(['l-alarme.mp3', 'le-sas-s-ouvre.ogg', 'qu-il-entre.png', 'plan-b.png', 'pont-c-est.png', 'salle-d.png'].map(titreDeFichier),
    ['L’alarme', 'Le sas s’ouvre', 'Qu’il entre', 'Plan b', 'Pont c est', 'Salle d']);
  assert.deepEqual(['machines-du-relais', 'escale.l-alarme', 'fond.'].map(nomDeCle), ['Machines du relais', 'L’alarme', 'fond.']);
  assert.deepEqual(['Le Colibri', 'Les Vigies', 'La Mante', 'Ilse Varn'].map(aNom), ['au Colibri', 'aux Vigies', 'à La Mante', 'à Ilse Varn']);
});
