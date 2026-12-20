// kanevas-navigation-univers-surfaces-modes — critère de sortie : `modesOuverts` sur un monde fixe (deux modes dont un `role: 'mj'`
// + `horsModeJoueur`), le contrôle dessiné seulement pour deux modes ouverts, l'adresse d'un mode, le rectangle de vue.
// Les attendus sont des littéraux de la fiche.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, root: join(import.meta.dirname, '..'), server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const m = (await vite.ssrLoadModule('./cadre/modes.ts')) as typeof import('./modes');
const v = (await vite.ssrLoadModule('./cadre/etat-de-vue.ts')) as typeof import('./etat-de-vue');
test.after(() => vite.close());

const Ic = (() => null) as never;
const preparer = { cle: 'preparer', libelle: 'Préparer', icone: Ic, chemin: '/u/:id/preparer', role: 'mj' as const, horsModeJoueur: true };
const jouer = { cle: 'jouer', libelle: 'Jouer', icone: Ic, chemin: '/u/:id/jouer' };
const modes = [preparer, jouer];
const cles = (l: readonly { cle: string }[]) => l.map((x) => x.cle);

test('MJ : les deux modes', () => assert.deepEqual(cles(m.modesOuverts(modes, 'mj', false)), ['preparer', 'jouer']));
test('MJ en Mode Joueur : un seul mode, « jouer »', () => assert.deepEqual(cles(m.modesOuverts(modes, 'mj', true)), ['jouer']));
test('joueuse : un seul mode, « jouer »', () => assert.deepEqual(cles(m.modesOuverts(modes, 'joueur', false)), ['jouer']));
test('outil sans modes : aucun', () => {
  assert.deepEqual(m.modesOuverts(undefined, 'mj', false), []);
  assert.deepEqual(m.modesOuverts([], 'mj', false), []);
});
test('rôle inconnu (univers pas encore lu) : aucun mode, jamais ceux du MJ', () => assert.deepEqual(m.modesOuverts(modes, undefined, false), []));
test('horsModeJoueur seul, sans role : absent en Mode Joueur, présent sinon, pour la joueuse comme pour le MJ', () => {
  const x = [{ ...jouer, horsModeJoueur: true }, { ...jouer, cle: 'autre' }];
  assert.deepEqual(cles(m.modesOuverts(x, 'mj', true)), ['autre']);
  assert.deepEqual(cles(m.modesOuverts(x, 'joueur', false)), ['jouer', 'autre']);
});
test('role mj sans horsModeJoueur : absent pour la joueuse et en Mode Joueur, présent pour le MJ', () => {
  const x = [{ ...preparer, horsModeJoueur: undefined }, jouer];
  assert.deepEqual(cles(m.modesOuverts(x, 'mj', false)), ['preparer', 'jouer']);
  assert.deepEqual(cles(m.modesOuverts(x, 'joueur', false)), ['jouer']);
  assert.deepEqual(cles(m.modesOuverts(x, 'mj', true)), ['jouer']);
});
test('le contrôle se dessine pour deux modes ouverts, pas pour un ni pour zéro', () => {
  assert.equal(m.controleDessine(m.modesOuverts(modes, 'mj', false)), true);
  assert.equal(m.controleDessine(m.modesOuverts(modes, 'joueur', false)), false);
  assert.equal(m.controleDessine([]), false);
});
test('cheminDuMode remplit les :param de la route courante, encodés, et laisse un param inconnu', () => {
  assert.equal(m.cheminDuMode(jouer, { id: '7' }), '/u/7/jouer');
  assert.equal(m.cheminDuMode(jouer, { id: 'a b' }), '/u/a%20b/jouer');
  assert.equal(m.cheminDuMode(jouer, {}), '/u/:id/jouer');
});
test('estRectVue : un rectangle de cases fini et non vide seulement', () => {
  assert.equal(v.estRectVue({ x: 1, y: -2, largeur: 10, hauteur: 5 }), true);
  for (const mauvais of [null, 3, {}, { x: 1, y: 1, largeur: 0, hauteur: 5 }, { x: 1, y: 1, largeur: 5, hauteur: -1 }, { x: NaN, y: 1, largeur: 5, hauteur: 5 }, { x: '1', y: 1, largeur: 5, hauteur: 5 }, { x: Infinity, y: 1, largeur: 5, hauteur: 5 }]) {
    assert.equal(v.estRectVue(mauvais), false, JSON.stringify(mauvais));
  }
});
test('vueInitiale sans fenêtre : null', () => assert.equal(v.vueInitiale(), null));
