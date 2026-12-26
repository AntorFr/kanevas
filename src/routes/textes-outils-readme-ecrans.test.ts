import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// kanevas-outils-textes, written from the fiche (not from the code): the README names « Modifier la carte » as the group of commands
// in wide layout and « Modifier la carte ▾ » as the button under 760 px; the ship catalogue page says a `vise` in a file is tolerated and ignored, never refused.
// Expectations are hard-coded literals; the test reads two files by path, never the tracked tree, so it cannot match itself.
const readme = readFileSync('README.md', 'utf8');
const catalogue = readFileSync('docs/systemes/vaisseaux/format-catalogue.md', 'utf8');
const LARGE = '« Modifier la carte » group (« Placer un système », « Tracer une route », « Dessiner une zone »; under 760 px';
// kanevas-navigation-univers-cartes-rendu-modes (E-21 as a surface): the « Galaxie ▾ » menu is gone, its entries are in « Commandes ».
const GESTES = 'the galaxy\'s own gestures are in « Commandes »';
const ETROIT = 'under 760 px they fold into the « Modifier la carte ▾ » button';
const OLD = 'use « Modifier la carte »';

test('README : en large, « Modifier la carte » est le groupe de commandes ; sous 760 px, le bouton « Modifier la carte ▾ »', () => {
  assert.ok(readme.includes(LARGE), 'le groupe « Modifier la carte » et ses trois commandes');
  assert.ok(readme.includes(GESTES), 'les gestes de la galaxie dans « Commandes »');
  assert.equal(readme.includes('« Galaxie ▾ »'), false, 'le menu « Galaxie ▾ » n’existe plus');
  assert.ok(readme.includes(ETROIT), 'le bouton « Modifier la carte ▾ » sous 760 px');
});

test('README : « Modifier la carte » n’est plus présenté comme un bouton à utiliser en large', () => {
  assert.equal(readme.includes(OLD), false);
  assert.equal(readme.includes('« Modifier la carte » button'), false);
});

test('docs/systemes/vaisseaux/format-catalogue.md : un « vise » du fichier est toléré et ignoré, aucun refus « élément visé exigé » n’est cité', () => {
  assert.ok(catalogue.includes('`vise` in a file is tolerated and ignored'));
  assert.equal(catalogue.includes('élément visé exigé'), false);
});
