import assert from 'node:assert/strict';
import { test } from 'node:test';

import { titreDeFichier } from './nommer.js';

test('le nom d’un fichier se lit comme un titre, sans son extension', () => {
  assert.deepEqual(['relais-kestrel.png', 'Le quai 9.JPG', 'champ_d-epaves.webp', 'Tension', 'v1.2 du plan', '.png', '--.png'].map(titreDeFichier),
    ['Relais kestrel', 'Le quai 9', 'Champ d epaves', 'Tension', 'v1.2 du plan', '.png', '--']);
});
