// Tests of kanevas-tableau-liens-moteur on the engine alone (AD-tableau-liens-1): the exact place of each link of a
// cell, tables without a link form as the library renders them, and GM blocks. Literal expectations.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import MarkdownIt from 'markdown-it';

import { contenuPublic, extraireLiens, rendreMarkdown } from './markdown.js';

const ecrits = (source: string) => extraireLiens(source).map((l) => source.slice(l.debut, l.fin));

test('place : barre échappée seule dans un tableau, par id et par clé', () => {
  assert.deepEqual(ecrits('| a | b |\n|---|---|\n| q | [[2\\|y]] |'), ['[[2\\|y]]']);
  assert.deepEqual(ecrits('| a | b |\n|---|---|\n| [[cle:k\\|t]] | q |'), ['[[cle:k\\|t]]']);
});

test('place : barre échappée seule, tableau en citation et liste avec CRLF', () => {
  assert.deepEqual(ecrits('> - | a | b |\r\n>   |---|---|\r\n>   | q | [[2\\|y]] |'), ['[[2\\|y]]']);
});

test('place : lien nu après la même forme en code dans la case voisine', () => {
  const source = '| a | b |\n|---|---|\n| `[[1]]` | [[1]] |';
  assert.deepEqual(extraireLiens(source).map((l) => l.debut), [source.lastIndexOf('[[1]]')]);
});

test('place : même texte dans deux cases dont une en code, avec barre', () => {
  const source = '| a | b |\n|---|---|\n| `[[1|x]]` | [[1|x]] |';
  assert.deepEqual(extraireLiens(source).map((l) => l.debut), [source.lastIndexOf('[[1|x]]')]);
});

test('place : barre échappée hors lien avant le lien, liste, bloc MJ et CRLF', () => {
  const source = ':::mj\r\n- | a | b |\r\n  |---|---|\r\n  | p\\|q [[1|x]] | [[2\\|y]] |\r\n:::';
  assert.deepEqual(extraireLiens(source).map((l) => [source.slice(l.debut, l.fin), l.dansBlocMJ]), [
    ['[[1|x]]', true],
    ['[[2\\|y]]', true],
  ]);
});

test('tableaux sans forme de lien : même HTML que la bibliothèque seule', () => {
  const seule = new MarkdownIt({ html: false, breaks: true, linkify: false, typographer: false });
  for (const source of [
    '| a | b |\n|---|:-:|\n| c \\| d | `e|f` |',
    'a | b\n--|--\n[[ | ]] | x',
    '| [[1| |\n|---|\n| [[0|z]] |',
    '> | a |\n> |---|\n> | [[x|y]] |',
    'texte\n| a | b |\n|---|---|\n| c |\n\nfin | ici',
  ]) {
    assert.equal(rendreMarkdown(source, { nature: 'section' }), seule.render(source), JSON.stringify(source));
  }
});

// AD-tableau-liens-1: the mask is computed once per parse, never once per line, let alone once per cell. A section
// holds up to 100,000 characters, and the links of a text are extracted at each save and at each read.
test('extraction : une ligne de 4 000 cases avec un lien ne bloque pas le serveur', () => {
  const source = `|${'[[1|x]]|'.repeat(4000)}\n|${'-|'.repeat(4000)}`;
  const depart = performance.now();
  assert.equal(extraireLiens(source).length, 4000);
  const duree = performance.now() - depart;
  assert.ok(duree < 2000, `${Math.round(duree)} ms`);
});

test('contenu public : aucun mot d’un bloc MJ collé à un tableau avec liens ne sort', () => {
  for (const source of [
    '| a |\n|---|\n| [[1|x]] |\n:::mj\nSECRET\n:::',
    '[[1|x]]\n--|--\n:::mj\nSECRET\n:::',
    ':::mj\n| a |\n|---|\n| [[1\\|SECRET]] |\n:::',
    '> | a |\n> |---|\n> | [[1|x]] |\n> :::mj\n> SECRET\n> :::',
  ]) {
    assert.ok(!contenuPublic(source).includes('SECRET'), JSON.stringify(source));
  }
});

// A row is located once and reused by its cells: each row must keep its own place, whatever its indentation.
test('place : plusieurs lignes aux retraits différents, en citation et liste avec CRLF', () => {
  const source = '> - | [[1|a]] | b |\r\n>   |---|---|\r\n>    | [[2|c]] | [[3\\|d]] |\r\n>   |   [[4|e]] | [[5]] |';
  assert.deepEqual(extraireLiens(source).map((l) => [source.slice(l.debut, l.fin), l.debut]), [
    ['[[1|a]]', 6],
    ['[[2|c]]', source.indexOf('[[2|c]]')],
    ['[[3\\|d]]', source.indexOf('[[3\\|d]]')],
    ['[[4|e]]', source.indexOf('[[4|e]]')],
    ['[[5]]', source.indexOf('[[5]]')],
  ]);
});
