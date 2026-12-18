// kanevas-carte-rendu-zones-illustrations-dessin: the drawn picture of a formation, read from the criterion.
// Expected values are written by hand (colours as literal triples), never recomputed with the code under test.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { COULEUR_VOILE_NEUTRE, deplacementLentille, familleDe, primitivesDe, reglagesDe } from './illustration-formation.ts';
import type { FormationSysteme } from './types.ts';

const f = (forme: 'anneau' | 'nuage', parametres: Record<string, unknown> = {}, cle = 'f1'): FormationSysteme =>
  ({ cle, forme, nom: null, parametres, etoile_rang: 0 });

const rvb = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const nappes = (l: ReturnType<typeof primitivesDe>) => l.filter((p) => p.k === 'nappe');
const cumulee = (l: ReturnType<typeof primitivesDe>) => nappes(l).reduce((s, p) => s + p.opacite, 0);
function moyenne(l: ReturnType<typeof primitivesDe>): number[] {
  const n = nappes(l), tot = cumulee(l);
  return [0, 1, 2].map((c) => n.reduce((s, p) => s + rvb(p.couleur)[c] * p.opacite, 0) / tot);
}
const proche = (a: number[], b: number[]) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} ≠ ${b}`));
const dist = (p: { x: number; y: number }, cote: number) => Math.hypot(p.x - cote / 2, p.y - (cote * 3) / 8);
const somme = (l: ReturnType<typeof primitivesDe>, cote: number) => l.filter((p) => p.k === 'etoile').reduce((s, p) => s + dist(p, cote), 0);

describe('familleDe', () => {
  test('anneau → ceinture, nuage → nébuleuse, nuage à lentille → anomalie', () => {
    assert.equal(familleDe(f('anneau')), 'ceinture');
    assert.equal(familleDe(f('nuage')), 'nebuleuse');
    assert.equal(familleDe(f('nuage', { lentille: { force: 1 } })), 'anomalie');
    assert.equal(familleDe(f('nuage', { lentille: {} })), 'anomalie');
  });
  test('une lentille qui n’est pas un objet ne fait pas une anomalie ; un anneau reste ceinture', () => {
    for (const l of [null, 2, 'x', [1], undefined]) assert.equal(familleDe(f('nuage', { lentille: l })), 'nebuleuse');
    assert.equal(familleDe(f('anneau', { lentille: { force: 1 } })), 'ceinture');
  });
});

describe('reglagesDe : défauts de la table', () => {
  test('sans voile ni lentille', () => {
    const r = reglagesDe(f('nuage'));
    assert.equal(r.voile.force, 0.5);
    assert.equal(r.voile.couleur, '#8899aa');
    assert.equal(r.lentille, null);
    assert.equal(COULEUR_VOILE_NEUTRE, '#8899aa');
  });
  test('lentille vide : force 1, couleur #ffffff ; clés non finies → défaut, rien n’est borné', () => {
    assert.deepEqual(reglagesDe(f('nuage', { lentille: {} })).lentille, { force: 1, couleur: '#ffffff' });
    assert.equal(reglagesDe(f('nuage', { lentille: { force: Infinity } })).lentille?.force, 1);
    assert.equal(reglagesDe(f('nuage', { voile: { force: NaN } })).voile.force, 0.5);
    assert.equal(reglagesDe(f('nuage', { voile: { force: '0.9' } })).voile.force, 0.5);
    assert.equal(reglagesDe(f('nuage', { voile: { force: 7 } })).voile.force, 7);
    assert.equal(reglagesDe(f('nuage', { voile: { force: -2 } })).voile.force, -2);
    assert.equal(reglagesDe(f('nuage', { lentille: { force: 0 } })).lentille?.force, 0);
  });
});

describe('primitivesDe', () => {
  test('même formation, même liste ; deux clés, deux listes', () => {
    for (const fo of [f('anneau'), f('nuage'), f('nuage', { lentille: {} })]) {
      assert.deepEqual(primitivesDe(fo, 280), primitivesDe({ ...fo }, 280));
      assert.notDeepEqual(primitivesDe(fo, 280), primitivesDe({ ...fo, cle: 'autre' }, 280));
    }
  });
  test('ceinture : grains et étoile, aucune nappe', () => {
    const l = primitivesDe(f('anneau'), 280);
    assert.ok(l.some((p) => p.k === 'grain'));
    assert.ok(!l.some((p) => p.k === 'nappe'));
  });
  test('toute primitive est finie', () => {
    for (const fo of [f('anneau'), f('nuage'), f('nuage', { lentille: { force: 50 } })])
      for (const p of primitivesDe(fo, 280)) for (const v of [p.x, p.y, p.r, p.opacite]) assert.ok(Number.isFinite(v));
  });
  test('nébuleuse : opacité cumulée croît avec voile.force (0,8 > 0,2)', () => {
    const fort = cumulee(primitivesDe(f('nuage', { voile: { couleur: '#336699', force: 0.8 } }), 280));
    const faible = cumulee(primitivesDe(f('nuage', { voile: { couleur: '#336699', force: 0.2 } }), 280));
    assert.ok(fort > faible && faible > 0);
  });
  test('nébuleuse : couleur moyenne exacte, chaque nappe d’une seule couleur', () => {
    for (const [c, att] of [['#336699', [51, 102, 153]], ['#993333', [153, 51, 51]]] as const) {
      const l = primitivesDe(f('nuage', { voile: { couleur: c, force: 0.7 } }), 280);
      assert.ok(nappes(l).length > 0);
      for (const n of nappes(l)) assert.equal(n.couleur, c);
      proche(moyenne(l), [...att]);
    }
  });
  test('sans voile : teinte neutre (136, 153, 170), force 0,5', () => {
    const l = primitivesDe(f('nuage'), 280);
    proche(moyenne(l), [136, 153, 170]);
    const p = primitivesDe(f('nuage', { voile: { couleur: '#8899aa', force: 0.5 } }), 280);
    assert.deepEqual(l, p);
  });
  test('anomalie : force 2 écarte les étoiles de fond plus que 0,5 ; défaut = force 1', () => {
    const a = (force?: number) => primitivesDe(f('nuage', { lentille: force === undefined ? {} : { force } }), 280);
    assert.ok(somme(a(2), 280) > somme(a(0.5), 280));
    assert.ok(somme(a(0.5), 280) > somme(a(0), 280));
    assert.deepEqual(a(), a(1));
  });
  test('anomalie : l’anneau du bord porte la couleur de la lentille (défaut #ffffff)', () => {
    const an = (p: Record<string, unknown>) => primitivesDe(f('nuage', p), 280).filter((x) => x.k === 'anneau');
    assert.deepEqual(an({ lentille: { couleur: '#7fd6ff' } }).map((x) => x.couleur), ['#7fd6ff']);
    assert.deepEqual(an({ lentille: {} }).map((x) => x.couleur), ['#ffffff']);
    assert.equal(an({}).length, 0);
  });
  test('la lentille ne change pas les nappes d’une anomalie sans voile', () => {
    proche(moyenne(primitivesDe(f('nuage', { lentille: {} }), 280)), [136, 153, 170]);
  });
  test('deplacementLentille croît avec la force et décroît avec la distance', () => {
    assert.ok(deplacementLentille(2, 50, 40) > deplacementLentille(1, 50, 40));
    assert.ok(deplacementLentille(1, 20, 40) > deplacementLentille(1, 80, 40));
    assert.equal(deplacementLentille(0, 50, 40), 0);
  });
});
