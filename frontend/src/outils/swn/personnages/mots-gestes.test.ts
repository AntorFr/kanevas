// The words of the character gestures shared by the Journal (E-45) and E-24 (AD-personnages-gerer-5): written by hand from the design.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { motDuGeste } from './format';

test('mots des gestes : ceux que la conception de la tranche fixe', () => {
  assert.equal(motDuGeste('xp'), 'XP donnée');
  assert.equal(motDuGeste('joueur'), 'Joueur changé');
  assert.equal(motDuGeste('fiche'), 'Lien à la fiche de la base changé');
  assert.equal(motDuGeste('identite'), 'Identité modifiée');
  assert.equal(motDuGeste('supprimer'), 'Personnage supprimé');
  assert.equal(motDuGeste('creer'), 'Personnage créé');
  assert.equal(motDuGeste('import'), 'Importé');
});

test('mots des gestes : un geste inconnu ou absent se lit « inconnu »', () => {
  assert.equal(motDuGeste('nimportequoi'), 'inconnu');
  assert.equal(motDuGeste(null), 'inconnu');
});
