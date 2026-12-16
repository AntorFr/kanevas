import assert from 'node:assert/strict';
import { test } from 'node:test';

// Review of kanevas-carte-rendu-apercus-resume (AD-apercus-1): `texteBrut` on literal values.
process.env.NODE_ENV = 'test';
const { texteBrut, contenuPublic } = await import('./markdown.js');

test('texteBrut : titre, liste, emphase et lien rendent leur texte sans marque ni cible', () => {
  assert.equal(texteBrut('# Titre\n\nUn **gras** et un [lien](https://exemple.test/x).\n\n- un\n- deux', 280),
    'Titre Un gras et un lien. un deux');
});

test("texteBrut : un texte plus court que le maximum est rendu entier ; vide donne vide", () => {
  assert.equal(texteBrut('Court.', 280), 'Court.');
  assert.equal(texteBrut('', 280), '');
  assert.equal(texteBrut('   \n\n  ', 280), '');
});

test('texteBrut : une image et un bloc de code ne donnent rien ; un lien [[…]] donne son texte', () => {
  assert.equal(texteBrut('Avant\n\n![alt](http://a.test/i.png)\n\n```\ncode\n```\n\nAprès', 280), 'Avant Après');
  assert.equal(texteBrut('Voir [[12|Aldric]] ici', 280), 'Voir Aldric ici');
});

test('texteBrut ne retire rien lui-même : un bloc :::mj donné reste (c\'est contenu_public qui le retire)', () => {
  const source = 'Public.\n\n:::mj\nSecret du MJ\n:::\n\nFin.';
  assert.ok(texteBrut(source, 280).includes('Secret du MJ'));
  assert.equal(texteBrut(contenuPublic(source), 280), 'Public. Fin.');
});

test('texteBrut : 400 caractères sont coupés à 280 au plus, sur une limite de mot, « … » compris', () => {
  const mots = Array.from({ length: 80 }, (_, i) => `mot${String(i % 10)}x`).join(' '); // 80 × 5 + 79 = 479
  assert.ok(mots.length > 400);
  const t = texteBrut(mots, 280);
  assert.ok(t.length <= 280, `longueur ${t.length}`);
  assert.ok(t.endsWith('…'));
  const corps = t.slice(0, -1);
  assert.ok(corps.split(' ').every((m) => /^mot\dx$/.test(m)), 'aucun mot coupé');
  assert.ok(!corps.endsWith(' '));
  assert.ok(mots.startsWith(corps));
  assert.ok(t.length >= 270, 'ne coupe pas bien avant la limite');
});

test('texteBrut : un texte de exactement max passe entier, max + 1 est coupé', () => {
  const dix = 'aaaa bbbb'; // 9
  assert.equal(texteBrut(dix, 9), dix);
  assert.equal(texteBrut(dix, 8), 'aaaa…');
  assert.ok(texteBrut('abcdefghij klm', 5).length <= 5);
});
