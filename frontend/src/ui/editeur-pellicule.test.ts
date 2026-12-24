// kanevas-pellicule-editeur (B-pellicule-1, E-pellicule-2, AD-pellicule-5): the block written by the editor's « Pellicule ».
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { blocPellicule, dansPellicule, insererPellicule } from './editeur-logique';

const F = [
  { nom: 'a.png', id: 11 },
  { nom: 'b.png', id: 13 },
  { nom: 'c.png', id: 12 },
];

test('blocPellicule de trois fichiers : cinq lignes dans l’ordre donné', () => {
  assert.deepEqual(blocPellicule(F).split('\n'), [
    '+++pellicule',
    '![a.png](fichier:11)',
    '![b.png](fichier:13)',
    '![c.png](fichier:12)',
    '+++',
  ]);
});

const T = 'Avant\n+++pellicule\n![a](fichier:1)\n![b](fichier:2)\n+++\nAprès';
const debut = (s: string) => T.indexOf(s);

test('dansPellicule : vrai sur une ligne d’image et sur une ligne vide entre les clôtures', () => {
  assert.equal(dansPellicule(T, debut('![b]') + 3), true);
  assert.equal(dansPellicule(T, debut('![a]')), true);
  const v = '+++pellicule\n\n+++';
  assert.equal(dansPellicule(v, 13), true);
});

test('dansPellicule : faux sur la ligne d’ouverture, après la clôture et avant le bloc', () => {
  assert.equal(dansPellicule(T, debut('+++pellicule')), false);
  assert.equal(dansPellicule(T, debut('+++pellicule') + 5), false);
  assert.equal(dansPellicule(T, debut('+++\nAprès') + 3), false);
  assert.equal(dansPellicule(T, T.length), false);
  assert.equal(dansPellicule(T, 2), false);
});

test('dansPellicule : faux pour un +++pellicule dans un bloc de code', () => {
  const c = '```\n+++pellicule\n![a](fichier:1)\n+++\n```';
  assert.equal(dansPellicule(c, c.indexOf('![a]') + 2), false);
  const tilde = '~~~\n+++pellicule\n![a](fichier:1)\n~~~\nfin';
  assert.equal(dansPellicule(tilde, tilde.indexOf('![a]') + 2), false);
});

test('dansPellicule : pellicule non fermée, le bloc court jusqu’à la fin', () => {
  const o = '+++pellicule\n![a](fichier:1)';
  assert.equal(dansPellicule(o, o.length), true);
});

test('dansPellicule : « +++pelliculeX » n’ouvre rien', () => {
  const o = '+++pelliculeX\n![a](fichier:1)\n+++';
  assert.equal(dansPellicule(o, o.indexOf('![a]') + 1), false);
});

test('insertion au milieu d’un paragraphe : le bloc sur ses lignes, curseur après +++', () => {
  const t = 'Bonjour le monde';
  const r = insererPellicule(t, 8, 8, F);
  assert.equal(r.texte, `Bonjour \n${blocPellicule(F)}\nle monde`);
  assert.equal(r.texte.slice(0, r.debut).endsWith('\n+++'), true);
  assert.equal(r.debut, r.fin);
  assert.equal(dansPellicule(r.texte, r.debut), false);
});

test('insertion dans une pellicule : lignes ajoutées après la ligne du curseur, aucune clôture de plus', () => {
  const p = debut('![a]') + 4;
  const r = insererPellicule(T, p, p, [{ nom: 'n.png', id: 9 }]);
  assert.equal(r.texte, 'Avant\n+++pellicule\n![a](fichier:1)\n![n.png](fichier:9)\n![b](fichier:2)\n+++\nAprès');
  assert.equal(r.texte.split('\n').filter((l) => l.startsWith('+++')).length, 2);
});

test('insertion sur une ligne vide d’une pellicule : la ligne est remplie', () => {
  const t = '+++pellicule\n\n+++';
  const r = insererPellicule(t, 13, 13, [{ nom: 'n.png', id: 9 }]);
  assert.equal(r.texte, '+++pellicule\n![n.png](fichier:9)\n+++');
});

test('curseur au début de la ligne de clôture : les images restent dans le bloc', () => {
  const p = debut('+++\nAprès');
  const r = insererPellicule(T, p, p, [{ nom: 'n.png', id: 9 }]);
  const lignes = r.texte.split('\n');
  const iImg = lignes.indexOf('![n.png](fichier:9)');
  const iFin = lignes.lastIndexOf('+++');
  assert.ok(iImg > 0 && iImg < iFin, `image avant la clôture : ${JSON.stringify(lignes)}`);
});

test('curseur sur la ligne d’ouverture : un bloc entier, pas d’images nues dans l’ancien bloc', () => {
  const p = debut('+++pellicule') + 12;
  const r = insererPellicule(T, p, p, F);
  assert.equal(r.texte.split('\n').filter((l) => l === '+++pellicule').length, 2);
});
