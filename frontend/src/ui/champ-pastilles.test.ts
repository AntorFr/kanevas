// kanevas-sons-classement-champ-pastilles: the pill field of the design system (charte « Pill field »).
// Expected values are literals from the fiche's criterion, not recomputed.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ajouterPastille } from './champ-pastilles';

test('pastille : un doublon sans la casse est ignoré, sans erreur', () => {
  assert.deepEqual(ajouterPastille(['Forêt'], ' forêt ', 20, 40, 'étiquettes'), { liste: ['Forêt'] });
});

test('pastille : le vide est ignoré, le texte est rogné', () => {
  assert.deepEqual(ajouterPastille(['a'], '   ', 20, 40, 'étiquettes'), { liste: ['a'] });
  assert.deepEqual(ajouterPastille(['a'], '  b ', 20, 40, 'étiquettes'), { liste: ['a', 'b'] });
});

test('pastille : le plafond passé en paramètre refuse la valeur au-delà', () => {
  assert.deepEqual(ajouterPastille(['a', 'b'], 'c', 2, 40, 'alias'), { liste: ['a', 'b'], erreur: '2 alias au plus.' });
  assert.deepEqual(ajouterPastille(['a'], 'b', 2, 40, 'alias'), { liste: ['a', 'b'] });
});

test('pastille : la longueur se compte en caractères, pas en unités UTF-16', () => {
  const quarante = '😀'.repeat(40);
  assert.deepEqual(ajouterPastille([], quarante, 20, 40, 'étiquettes'), { liste: [quarante] });
  assert.equal(ajouterPastille([], quarante + 'a', 20, 40, 'étiquettes').erreur, '40 caractères au plus.');
});
