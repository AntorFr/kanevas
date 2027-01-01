// Review tests of kanevas-navigation-univers-annexe-retour: the pure parts of `cadre/retour.ts` and `retour-stockage.ts`
// (the copy in `sessionStorage`, the read of a copy by `vueInitiale`, the shape of `EtatVue` — a compile test). `retour.ts` itself
// imports the surface context (CSS), which Node cannot load: its functions are played in Chromium by `retour-barre.test.ts`.
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';

import { vueInitiale } from './etat-de-vue';
import type { EtatVue } from './retour';
import { ecrireCopie, lireCopie, MAX_COPIES, PREFIXE_VUE } from './retour-stockage';

class Stockage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
  cles() { return [...this.m.keys()]; }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;
let s: Stockage;
beforeEach(() => {
  s = new Stockage();
  g.window = { sessionStorage: s, history: { state: null } };
});

describe('copie sessionStorage', () => {
  test('écrite sous kanevas:vue:<clé>, relue telle quelle', () => {
    ecrireCopie('k1', { vue: { x: 1, y: 2, largeur: 3, hauteur: 4 }, etat: { selection: ['a'] }, idx: 2 });
    assert.ok(s.cles().includes(PREFIXE_VUE + 'k1'));
    assert.deepEqual(lireCopie('k1'), { vue: { x: 1, y: 2, largeur: 3, hauteur: 4 }, etat: { selection: ['a'] }, idx: 2 });
    assert.equal(lireCopie('absente'), null);
  });
  test('la 31e entrée ôte la plus ancienne (30 au plus)', () => {
    for (let i = 1; i <= MAX_COPIES; i++) ecrireCopie('c' + i, { idx: i });
    assert.ok(lireCopie('c1'));
    assert.equal(s.cles().filter((k) => k.startsWith(PREFIXE_VUE)).length, 30);
    ecrireCopie('c31', { idx: 31 });
    assert.equal(lireCopie('c1'), null, 'la plus ancienne est ôtée');
    assert.ok(lireCopie('c2'));
    assert.ok(lireCopie('c31'));
    assert.equal(s.cles().filter((k) => k.startsWith(PREFIXE_VUE)).length, 30);
  });
  test('réécrire une clé existante ne compte pas deux fois et la rend la plus récente', () => {
    for (let i = 1; i <= MAX_COPIES; i++) ecrireCopie('c' + i, { idx: i });
    ecrireCopie('c1', { idx: 100 });
    assert.equal(s.cles().filter((k) => k.startsWith(PREFIXE_VUE)).length, 30);
    ecrireCopie('c31', {});
    assert.equal(lireCopie('c2'), null, 'c2 est devenue la plus ancienne');
    assert.deepEqual(lireCopie('c1'), { idx: 100 });
  });
  test('un stockage refusé ou un JSON abîmé : pas d’exception, null', () => {
    s.setItem(PREFIXE_VUE + 'x', '{pas du json');
    assert.equal(lireCopie('x'), null);
    s.setItem = () => { throw new Error('quota'); };
    assert.doesNotThrow(() => ecrireCopie('y', { idx: 1 }));
    g.window = {};
    assert.equal(lireCopie('x'), null);
  });
  test('la copie ne porte que ce qu’on lui donne : ni titre ni texte par elle-même', () => {
    ecrireCopie('k', { vue: { x: 1, y: 1, largeur: 1, hauteur: 1 }, etat: { selection: ['7'], outil: 'mesure' }, idx: 1 });
    assert.deepEqual(Object.keys(JSON.parse(s.getItem(PREFIXE_VUE + 'k')!)).sort(), ['etat', 'idx', 'vue']);
  });
});

describe('rechargement simulé : history.state vide, même sessionStorage', () => {
  test('vueInitiale relit le rectangle sous usr, sinon sur la copie de la clé ; jamais à la racine', () => {
    const rect = { x: 3, y: -4, largeur: 12, hauteur: 7 };
    ecrireCopie('K', { vue: rect, etat: { selection: ['1'] }, idx: 1 });
    g.window.history.state = { usr: { vue: rect }, key: 'autre' };
    assert.deepEqual(vueInitiale(), rect, 'sous usr');
    g.window.history.state = { key: 'K', idx: 1 }; // reload: no usr
    assert.deepEqual(vueInitiale(), rect, 'repli sur la copie');
    g.window.history.state = { key: 'inconnue' };
    assert.equal(vueInitiale(), null);
    g.window.history.state = { vue: rect, key: 'inconnue' }; // a read at the root is wrong
    assert.equal(vueInitiale(), null, 'la racine de history.state n’est pas lue');
    g.window.history.state = { key: 'K', usr: { vue: { x: 1 } } };
    assert.deepEqual(vueInitiale(), rect, 'un usr.vue invalide laisse le repli à la copie');
  });
});

describe('EtatVue', () => {
  test('un champ texte hors ids et clés ne compile pas', () => {
    // @ts-expect-error — `titre` is not a field of EtatVue
    const a: EtatVue = { titre: 'Aldric' };
    // @ts-expect-error — nor a text beside the panel's tab key
    const b: EtatVue = { panneau: { ouvert: true, titre: 'Notes' } };
    // @ts-expect-error — nor a camera
    const c: EtatVue = { camera: { x: 1 } };
    const ok: EtatVue = { selection: ['1'], panneau: { ouvert: false, onglet: 'notes' }, outil: 'mesure' };
    assert.ok(a && b && c && ok);
  });
});
