// Vérification indépendante de kanevas-carte-rendu-modes (B-121), écrite depuis le critère de sortie : les modes offerts
// par rôle et le mode lu dans l'adresse. Attendus littéraux.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { modeDeLAdresse, modesDe } from './mode.ts';

test('une joueuse a consulter et voyage, jamais créer / modifier', () => {
  assert.deepEqual(modesDe('joueur', false), ['consulter', 'voyage']);
});

test('un MJ en mode joueur a consulter et voyage seulement', () => {
  assert.deepEqual(modesDe('mj', true), ['consulter', 'voyage']);
});

test('un MJ hors mode joueur a les trois modes, créer / modifier en dernier', () => {
  assert.deepEqual(modesDe('mj', false), ['consulter', 'voyage', 'edition']);
});

test('?mode=edition pour une joueuse rend consulter', () => {
  assert.equal(modeDeLAdresse('?mode=edition', ['consulter', 'voyage']), 'consulter');
});

test('?mode=voyage pour une joueuse rend voyage', () => {
  assert.equal(modeDeLAdresse('?mode=voyage', ['consulter', 'voyage']), 'voyage');
});

test('?mode=edition pour un MJ hors mode joueur rend edition', () => {
  assert.equal(modeDeLAdresse('?mode=edition', ['consulter', 'voyage', 'edition']), 'edition');
});

test('adresse sans mode, mode inconnu ou vide : consulter', () => {
  const tous = ['consulter', 'voyage', 'edition'] as const;
  assert.equal(modeDeLAdresse('', tous), 'consulter');
  assert.equal(modeDeLAdresse('?mode=', tous), 'consulter');
  assert.equal(modeDeLAdresse('?mode=nimporte', tous), 'consulter');
  assert.equal(modeDeLAdresse('?zones=toutes', tous), 'consulter');
});
