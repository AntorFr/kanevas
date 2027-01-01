// Review tests of kanevas-navigation-univers-annexe-panneau: `ficheDeAdresse` and `estExterne` (AD-annexe-3), from the criterion.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { estExterne, ficheDeAdresse } from './annexe-liens';

test('ficheDeAdresse : id numérique de l’univers par sa clé ou son id', () => {
  assert.equal(ficheDeAdresse('/univers/lame/fiche/42', ['lame', 7]), 42);
  assert.equal(ficheDeAdresse('/univers/7/fiche/42', ['lame', 7]), 42);
  assert.equal(ficheDeAdresse('/univers/lame/fiche/42/', 'lame'), 42);
  assert.equal(ficheDeAdresse('/univers/lame/fiche/42?mode=joueur#x', 'lame'), 42);
});

test('ficheDeAdresse : adresse lisible a/b → « a:b », avec types connus', () => {
  assert.equal(ficheDeAdresse('/univers/lame/lieu/taverne', 'lame', ['lieu', 'pnj']), 'lieu:taverne');
  assert.equal(ficheDeAdresse('/univers/lame/outils/taverne', 'lame', ['lieu', 'pnj']), null, 'a n’est pas un type connu');
  assert.equal(ficheDeAdresse('/univers/lame/cartes/12', 'lame'), null, 'sans types connus, « cartes » est un outil');
  assert.equal(ficheDeAdresse('/univers/lame/fiche/ancienne-cle', 'lame'), 'ancienne-cle');
});

test('ficheDeAdresse : un autre univers, un outil, une forme étrangère → null', () => {
  assert.equal(ficheDeAdresse('/univers/autre/fiche/42', ['lame', 7]), null);
  assert.equal(ficheDeAdresse('/univers/8/fiche/42', ['lame', 7]), null);
  assert.equal(ficheDeAdresse('/univers/lame/outils/swn', 'lame'), null);
  assert.equal(ficheDeAdresse('/univers/lame/fiche', 'lame'), null);
  assert.equal(ficheDeAdresse('/univers/lame', 'lame'), null);
  assert.equal(ficheDeAdresse('/univers/lame/fiche/42/extra', 'lame'), null);
  assert.equal(ficheDeAdresse('/univers/lame/fiche/', 'lame'), null);
  assert.equal(ficheDeAdresse('/recherche', 'lame'), null);
});

test('ficheDeAdresse : externe, relatif, protocole relatif et encodage cassé → null', () => {
  assert.equal(ficheDeAdresse('https://exemple.org/univers/lame/fiche/42', 'lame'), null);
  assert.equal(ficheDeAdresse('//exemple.org/univers/lame/fiche/42', 'lame'), null);
  assert.equal(ficheDeAdresse('univers/lame/fiche/42', 'lame'), null);
  assert.equal(ficheDeAdresse('mailto:a@b.c', 'lame'), null);
  assert.equal(ficheDeAdresse('/univers/lame/fiche/%E0%A4%A', 'lame'), null);
  assert.equal(ficheDeAdresse('/univers/%E0%A4%A/fiche/4', '%E0%A4%A'), null);
});

test('estExterne : http, https, mailto seulement', () => {
  assert.equal(estExterne('https://a.b'), true);
  assert.equal(estExterne('HTTP://a.b'), true);
  assert.equal(estExterne('mailto:a@b.c'), true);
  assert.equal(estExterne('javascript:alert(1)'), false);
  assert.equal(estExterne('/univers/x'), false);
});
