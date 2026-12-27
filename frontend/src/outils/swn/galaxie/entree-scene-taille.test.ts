// kanevas-moteur-crateres-moteur: the photograph's input carries the sizes that scale the craters (AD-crateres-1). Expected values by hand.
// `PanneauCorps.tsx` reaches the style sheets through `ui/`, which Node cannot load: a hook makes `.css` an empty module.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { before, describe, test } from 'node:test';
import type { AstreSysteme, InterieurSysteme } from './types.ts';

type Scene = (astre: AstreSysteme, interieur: InterieurSysteme | undefined) => string | null;
let entreeScene: Scene;
before(async () => {
  register('data:text/javascript,' + encodeURIComponent(
    "export async function load(url, ctx, next) { if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true }; return next(url, ctx); }"));
  entreeScene = (await import('./PanneauCorps.tsx')).entreeScene;
});

const astre = (o: Partial<AstreSysteme> & Pick<AstreSysteme, 'cle' | 'genre' | 'type' | 'taille'>): AstreSysteme =>
  ({ parent_cle: null, etoile_rang: 0, nom: null, orbite: 1, heure: 0, aspect: {}, ...o });
const interieur = (astres: AstreSysteme[]): InterieurSysteme => ({ q: 0, r: 0, nom: null, etat: 'defini', astres, formations: [] });

describe('l’entrée de la photo', () => {
  const planete = astre({ cle: 'p', genre: 'planete', type: 'gazeuse', taille: 0.3, aspect: { graine: 3 } });
  const lune = astre({ cle: 'l', genre: 'lune', type: 'rocheux', taille: 0.01, parent_cle: 'p', aspect: { graine: 7 } });
  test('une lune porte sa taille et la taille de sa planète dans `mere`', () => {
    const e = JSON.parse(entreeScene(lune, interieur([planete, lune]))!);
    assert.equal(e.taille, 0.01);
    assert.deepEqual(e.mere, { type: 'gazeuse', taille: 0.3, aspect: { graine: 3 } });
  });
  test('une planète seule n’a pas de `mere`', () => {
    const e = JSON.parse(entreeScene(planete, interieur([planete, lune]))!);
    assert.equal(e.mere, undefined);
    assert.equal(e.taille, 0.3);
  });
});
