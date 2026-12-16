import assert from 'node:assert/strict';
import { test } from 'node:test';
import { U, asteroidesDeNuage, gazDeNuage, grainsDeCeinture, reperesReference } from './carte-geometrie.ts';
import type { Plan } from './carte-geometrie.ts';
import { etoilesDeTuile, tuilesDuCiel } from './fond-systeme.ts';
import type { FormationSysteme } from './types.ts';

// Whole-feature tests of kanevas-carte-rendu-habillage-ciel on the pure drawing of the sky (B-115, E-23 « The sky of a system »),
// written from the sheet's exit criterion and docs/ecrans.md, not from the code. Expected values are literals:
// the orbit radii are 44 × (orbit + 0,5) px, so orbit 4 is 198 px and orbit 6 is 286 px.
const polaire: Plan = (r, h) => [r * Math.sin((h * Math.PI) / 6), -r * Math.cos((h * Math.PI) / 6)];
const anneau = (cle: string, parametres: Record<string, unknown>): FormationSysteme => ({ cle, forme: 'anneau', nom: null, parametres, etoile_rang: 0 });
const nuage = (cle: string, parametres: Record<string, unknown>): FormationSysteme => ({ cle, forme: 'nuage', nom: null, parametres, etoile_rang: 0 });

test('B-115 le fond d’une clé est le même d’un chargement à l’autre, 240 étoiles par tuile, de 0,4 à 1,4 px', () => {
  const a = etoilesDeTuile('ciel-x', 0, 0);
  assert.equal(a.length, 240);
  assert.deepEqual(etoilesDeTuile('ciel-x', 0, 0), a);
  for (const e of a) { assert.ok(e.r >= 0.4 && e.r <= 1.4, `rayon ${e.r}`); assert.ok(e.x >= 0 && e.x < 1 && e.y >= 0 && e.y < 1); }
});

test('B-115 une autre clé ou une autre tuile donne un autre ciel', () => {
  const a = JSON.stringify(etoilesDeTuile('ciel-x', 0, 0));
  assert.notEqual(JSON.stringify(etoilesDeTuile('ciel-y', 0, 0)), a);
  assert.notEqual(JSON.stringify(etoilesDeTuile('ciel-x', 1, 0)), a);
  assert.notEqual(JSON.stringify(etoilesDeTuile('ciel-x', 0, 1)), a);
});

test('B-115 le zoom n’est pas un paramètre : les tuiles d’un écran de 1 000 × 800 sont 2 × 2 au repos', () => {
  assert.deepEqual(tuilesDuCiel(1000, 800), [{ i: 0, j: 0 }, { i: 1, j: 0 }, { i: 0, j: 1 }, { i: 1, j: 1 }]);
});

test('B-115 une ceinture : mêmes grains pour la même clé, d’autres pour une autre, tous entre les rayons 198 et 286', () => {
  const f = anneau('ceinture-a', { de: 4, a: 6, rochers: 0.8 });
  const g = grainsDeCeinture(f, polaire);
  assert.ok(g.length >= 800 && g.length <= 4000, `${g.length} grains`);
  assert.deepEqual(grainsDeCeinture(f, polaire), g);
  assert.notDeepEqual(grainsDeCeinture(anneau('ceinture-b', { de: 4, a: 6, rochers: 0.8 }), polaire), g);
  for (const x of g) { const d = Math.hypot(x.x, x.y); assert.ok(d >= 198 - 1e-6 && d <= 286 + 1e-6, `distance ${d}`); }
});

test('B-115 une ceinture est plus dense au milieu de sa bande que sur ses bords', () => {
  const g = grainsDeCeinture(anneau('ceinture-d', { de: 4, a: 6, rochers: 0.8 }), polaire);
  const tiers = [0, 0, 0];
  for (const x of g) tiers[Math.min(2, Math.floor(((Math.hypot(x.x, x.y) - 198) / 88) * 3))]!++;
  assert.ok(tiers[1]! > tiers[0]! && tiers[1]! > tiers[2]!, `tiers ${tiers}`);
});

test('B-115 bords d’une ceinture : sans rochers 800 grains, jamais vide ; rochers énormes ou absents : entre 800 et 4 000', () => {
  assert.equal(grainsDeCeinture(anneau('c0', { de: 4, a: 6, rochers: 0 }), polaire).length, 800);
  assert.equal(grainsDeCeinture(anneau('c9', { de: 4, a: 6, rochers: 99 }), polaire).length, 4000);
  const sans = grainsDeCeinture(anneau('cn', { de: 4, a: 6 }), polaire).length;
  assert.ok(sans >= 800 && sans <= 4000);
});

test('B-115 un nuage : 14 bouffées par centre, les mêmes pour la même clé, d’autres pour une autre', () => {
  const f = nuage('nuage-a', { orbite: 5, heure: 4, brume: '#c98a5a' });
  const g = gazDeNuage(f);
  assert.equal(g.length, 14);
  assert.deepEqual(gazDeNuage(f), g);
  assert.notDeepEqual(gazDeNuage(nuage('nuage-b', { orbite: 5, heure: 4 })), g);
  assert.equal(gazDeNuage(nuage('nuage-c', { centres: [[4, 2, 1], [6, 5, 1.5]] })).length, 28);
});

test('B-115 les astéroïdes d’un nuage : aucun sans rochers, 5 à 7 sommets, matériaux de la liste du nuage seulement', () => {
  assert.equal(asteroidesDeNuage(nuage('n0', { orbite: 5, heure: 4, rochers: 0 }), polaire).length, 0);
  const f = nuage('n1', { orbite: 5, heure: 4, rochers: 0.8, materiaux: [['roche', 3], ['glace', 1]] });
  const a = asteroidesDeNuage(f, polaire);
  assert.ok(a.length > 0);
  const vus = new Set<number>();
  for (const r of a) { assert.ok(r.sommets.length >= 5 && r.sommets.length <= 7, `${r.sommets.length} sommets`); assert.ok(r.m === 0 || r.m === 1, `matériau ${r.m}`); vus.add(r.m); }
  assert.equal(vus.size, 2, 'les deux matériaux sont dessinés');
  assert.deepEqual(asteroidesDeNuage(f, polaire), a);
});

test('B-115 douze repères d’heure, juste au-delà du cercle de transition comme la carte de référence (carte-allure) : 3 h à l’est, 12 h en haut, tous de même longueur', () => {
  const r = reperesReference(6, 1);
  assert.deepEqual(r.map((x) => x.h).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const h3 = r.find((x) => x.h === 3)!, h12 = r.find((x) => x.h === 12)!;
  assert.ok(h3.x1 > 6.5 * U && h3.x2 > h3.x1 && Math.abs(h3.y1) < 1e-9, 'à l’est, au-delà du cercle de transition (6,5 U)');
  assert.ok(h12.y1 < -6.5 * U && h12.y2 < h12.y1 && Math.abs(h12.x1) < 1e-9, 'en haut');
  const longueur = (x: typeof h3) => Math.hypot(x.x2 - x.x1, x.y2 - x.y1);
  for (const x of r) assert.ok(Math.abs(longueur(x) - longueur(h3)) < 1e-6, `heure ${x.h}`);
});
