// The pure sky of a system (AD-ciel-1 to 3, B-115) and its six tokens, on literal values.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  ASTEROIDES_PAR_CENTRE_MAX, PUFFS_PAR_CENTRE, U,
  asteroidesDeNuage, gazDeNuage, grainsDeCeinture, rayonOrbite, reperesReference, type Plan,
} from './carte-geometrie.ts';
import {
  ETOILES_PAR_TUILE, ETOILE_MAX_PX, ETOILE_MIN_PX, OPACITE_VOILE, PARALLAXE, PART_TEINTEE, TUILE_CIEL_PX, etoilesDeTuile,
} from './fond-systeme.ts';
import * as fond from './fond-systeme.ts';
import type { FormationSysteme } from './types.ts';

const polaire: Plan = (r, h) => { const t = (h / 12) * 2 * Math.PI; return [r * Math.sin(t), -r * Math.cos(t)]; };
const formation = (cle: string, forme: 'anneau' | 'nuage', parametres: Record<string, unknown>): FormationSysteme =>
  ({ cle, forme, nom: null, parametres, etoile_rang: 0 });
const anneau = (cle: string, rochers?: number) => formation(cle, 'anneau', { de: 4, a: 6, ...(rochers === undefined ? {} : { rochers }) });
const proche = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-5, `${a} ≉ ${b}`);

describe('fond étoilé (AD-ciel-1)', () => {
  it('constantes de la conception', () => {
    assert.deepEqual([TUILE_CIEL_PX, ETOILES_PAR_TUILE, ETOILE_MIN_PX, ETOILE_MAX_PX, PART_TEINTEE, PARALLAXE, OPACITE_VOILE], [512, 240, 0.4, 1.4, 0.3, 0.1, 0.14]);
  });
  it('une tuile : 240 étoiles, les mêmes deux fois, dans les bornes', () => {
    const a = etoilesDeTuile('3:-2', 0, 0);
    assert.equal(a.length, 240);
    assert.deepEqual(etoilesDeTuile('3:-2', 0, 0), a);
    for (const e of a) {
      assert.ok(e.x >= 0 && e.x < 1 && e.y >= 0 && e.y < 1);
      assert.ok(e.r >= 0.4 && e.r <= 1.4);
      assert.ok(e.l >= 0.3 && e.l <= 1);
    }
    const teintees = a.filter((e) => e.teintee).length;
    assert.ok(teintees > 0 && teintees < 240 * 0.6, `${teintees} teintées`);
  });
  it('une autre clé ou une autre tuile, un autre ensemble', () => {
    const a = JSON.stringify(etoilesDeTuile('3:-2', 0, 0));
    assert.notEqual(JSON.stringify(etoilesDeTuile('3:-1', 0, 0)), a);
    assert.notEqual(JSON.stringify(etoilesDeTuile('3:-2', 1, 0)), a);
    assert.notEqual(JSON.stringify(etoilesDeTuile('3:-2', 0, 1)), a);
    assert.notEqual(JSON.stringify(etoilesDeTuile('3:-2', 0, -1)), JSON.stringify(etoilesDeTuile('3:-2', 0, 1)));
  });
  it('tuilesDuCiel : 1 000 × 800 sans décalage = 2 × 2 tuiles, les mêmes à chaque appel (le zoom n’est pas un paramètre)', () => {
    const t = fond.tuilesDuCiel(1000, 800, [0, 0]);
    assert.deepEqual(t.map((x) => [x.i, x.j]), [[0, 0], [1, 0], [0, 1], [1, 1]]);
    assert.deepEqual(fond.tuilesDuCiel(1000, 800, [0, 0]), t);
  });
  it('tuilesDuCiel suit le décalage, négatif compris, et couvre tout l’écran', () => {
    const t = fond.tuilesDuCiel(1000, 800, [-100, 600]);
    const is = t.map((x) => x.i), js = t.map((x) => x.j);
    assert.equal(Math.min(...is), -1); assert.equal(Math.max(...is), 1);
    assert.equal(Math.min(...js), 1); assert.equal(Math.max(...js), 2);
    assert.equal(t.length, 6);
    assert.equal(new Set(t.map((x) => `${x.i}:${x.j}`)).size, t.length);
  });
});

describe('grainsDeCeinture (AD-ciel-2)', () => {
  const r4 = rayonOrbite(4), r6 = rayonOrbite(6);
  it('mêmes grains pour la même clé, autres pour une autre', () => {
    const a = grainsDeCeinture(anneau('ceinture-a', 0.8), polaire);
    assert.deepEqual(grainsDeCeinture(anneau('ceinture-a', 0.8), polaire), a);
    assert.notDeepEqual(grainsDeCeinture(anneau('ceinture-b', 0.8), polaire), a);
  });
  it('rochers 0,8 : entre 800 et 4 000, tous dans la bande, r et l dans les bornes', () => {
    const a = grainsDeCeinture(anneau('ceinture-a', 0.8), polaire);
    assert.ok(a.length > 800 && a.length < 4000);
    proche(a.length, Math.round(800 + (0.8 / 1.5) * 3200));
    for (const g of a) {
      const d = Math.hypot(g.x, g.y);
      assert.ok(d >= r4 - 1e-9 && d <= r6 + 1e-9, `${d}`);
      assert.ok(g.r >= 0.4 && g.r <= 1.6 && g.l >= 0.4 && g.l <= 1);
    }
  });
  it('rochers 0 : 800 ; absent : celui de 0,8 ; au-delà de 1,5 ou négatif : bornés', () => {
    assert.equal(grainsDeCeinture(anneau('c', 0), polaire).length, 800);
    assert.equal(grainsDeCeinture(anneau('c'), polaire).length, grainsDeCeinture(anneau('c', 0.8), polaire).length);
    assert.equal(grainsDeCeinture(anneau('c', 1.5), polaire).length, 4000);
    assert.equal(grainsDeCeinture(anneau('c', 9), polaire).length, 4000);
    assert.equal(grainsDeCeinture(anneau('c', -3), polaire).length, 800);
  });
  it('plus dense au milieu qu’aux bords', () => {
    const a = grainsDeCeinture(anneau('c', 1.5), polaire);
    const m = (r4 + r6) / 2, q = (r6 - r4) / 4;
    const centre = a.filter((g) => Math.abs(Math.hypot(g.x, g.y) - m) < q / 2).length;
    const bord = a.filter((g) => Math.abs(Math.hypot(g.x, g.y) - r4) < q / 2).length;
    assert.ok(centre > bord, `${centre} vs ${bord}`);
  });
  it('matériaux : seulement ceux de la liste, par poids ; absent ou inutilisable : une roche (index 0)', () => {
    const f = formation('c', 'anneau', { de: 4, a: 6, rochers: 1, materiaux: [['roche', 1], ['glace', 0], ['metal', 3]] });
    const ms = new Set(grainsDeCeinture(f, polaire).map((g) => g.m));
    assert.deepEqual([...ms].sort(), [0, 2]);
    for (const p of [{}, { materiaux: [] }, { materiaux: 'x' }, { materiaux: [['a', 0]] }, { materiaux: [[1, 2]] }]) {
      const g = grainsDeCeinture(formation('c', 'anneau', { de: 4, a: 6, ...p }), polaire);
      assert.ok(g.length > 0 && g.every((x) => x.m === 0), JSON.stringify(p));
    }
  });
  it('anneau étroit (a ≤ de) : ni NaN ni grain hors du plan', () => {
    const g = grainsDeCeinture(formation('c', 'anneau', { de: 5, a: 5 }), polaire);
    assert.ok(g.every((x) => Number.isFinite(x.x) && Number.isFinite(x.y)));
  });
});

describe('gazDeNuage et asteroidesDeNuage (AD-ciel-2)', () => {
  const un = (cle: string, p: Record<string, unknown> = {}) => formation(cle, 'nuage', { orbite: 3, heure: 4, ...p });
  it('14 bouffées par centre, les mêmes pour la même clé, bornes de rayon et d’alpha', () => {
    assert.equal(PUFFS_PAR_CENTRE, 14);
    const f = un('n');
    const a = gazDeNuage(f);
    assert.equal(a.length, 14);
    assert.deepEqual(gazDeNuage(un('n')), a);
    assert.notDeepEqual(gazDeNuage(un('m')), a);
    for (const b of a) { assert.ok(b.rayon >= 0.35 && b.rayon <= 0.7); assert.ok(b.alpha >= 0.1 && b.alpha <= 0.22); assert.ok(b.o >= 0 && Number.isFinite(b.h)); }
    assert.equal(gazDeNuage(un('n', { centres: [[2, 1, 1], [5, 7, 2], [8, 9, 1]] })).length, 42);
  });
  it('taille du centre : rayon en proportion (0,35 à 0,7 de la taille)', () => {
    for (const b of gazDeNuage(un('n', { centres: [[3, 4, 2]] }))) assert.ok(b.rayon >= 0.7 - 1e-9 && b.rayon <= 1.4 + 1e-9);
  });
  it('rochers 0 : aucun astéroïde', () => {
    assert.deepEqual(asteroidesDeNuage(un('n', { rochers: 0 }), polaire), []);
  });
  it('astéroïdes : nombre 60 × rochers × taille, 5 à 7 sommets, matériaux de la liste, déterministes', () => {
    const f = un('n', { rochers: 1, materiaux: [['roche', 1], ['glace', 1]] });
    const a = asteroidesDeNuage(f, polaire);
    assert.equal(ASTEROIDES_PAR_CENTRE_MAX, 60);
    assert.equal(a.length, 60);
    assert.deepEqual(asteroidesDeNuage(f, polaire), a);
    for (const r of a) {
      assert.ok(r.sommets.length >= 5 && r.sommets.length <= 7);
      assert.ok(r.sommets.every((s) => s >= 0.6 && s <= 1.1));
      assert.ok(r.r >= 1.5 && r.r <= 4);
      assert.ok(r.m === 0 || r.m === 1);
    }
    assert.deepEqual([...new Set(a.map((r) => r.m))].sort(), [0, 1]);
    assert.equal(asteroidesDeNuage(un('n', { rochers: 0.5 }), polaire).length, 30);
    assert.equal(asteroidesDeNuage(un('n', { rochers: 5 }), polaire).length, 60);
    assert.equal(asteroidesDeNuage(un('n', { rochers: 1, centres: [[3, 4, 2]] }), polaire).length, 120);
  });
  it('astéroïdes dans le disque du centre', () => {
    const [cx, cy] = polaire(rayonOrbite(3), 4);
    for (const r of asteroidesDeNuage(un('n', { rochers: 1 }), polaire)) assert.ok(Math.hypot(r.x - cx, r.y - cy) <= U + 1e-6);
  });
});

describe('reperesReference (AD-ciel-3, amendée par carte-allure)', () => {
  // Transition 4 orbits, scale 1: tick from rayonOrbite(4,55) = 5,05 U to rayonOrbite(4,68) = 5,18 U, number at rayonOrbite(4,85) = 5,35 U.
  const r = reperesReference(4, 1);
  it('12 repères, h de 1 à 12 une fois chacun', () => {
    assert.deepEqual(r.map((x) => x.h), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
  it('3 h : de (5,05 U ; 0) à (5,18 U ; 0), chiffre à (5,35 U ; 0)', () => {
    const t = r.find((x) => x.h === 3)!;
    proche(t.x1, 5.05 * U); proche(t.y1, 0); proche(t.x2, 5.18 * U); proche(t.y2, 0); proche(t.lx, 5.35 * U); proche(t.ly, 0);
  });
  it('12 h vers le haut, sans −0', () => {
    const t = r.find((x) => x.h === 12)!;
    proche(t.y1, -5.05 * U); proche(t.y2, -5.18 * U);
    assert.ok(!Object.is(t.x1, -0) && !Object.is(t.x2, -0));
  });
  it('même longueur à toute heure, vers l’extérieur ; l’échelle multiplie tout', () => {
    for (const t of r) {
      proche(Math.hypot(t.x1, t.y1), 5.05 * U); proche(Math.hypot(t.x2, t.y2), 5.18 * U); proche(Math.hypot(t.lx, t.ly), 5.35 * U);
    }
    const d = reperesReference(4, 2).find((x) => x.h === 3)!;
    proche(d.x1, 2 * 5.05 * U);
  });
  it('transition sous 1 orbite : l’échelle étirée des premières orbites ; 0 ou non-nombre : pas de NaN', () => {
    proche(reperesReference(0.2, 1).find((x) => x.h === 3)!.x1, 1.5 * U * 0.75);
    for (const T of [0, Number.NaN, -3]) for (const t of reperesReference(T, 1)) assert.ok([t.x1, t.y1, t.x2, t.y2, t.lx, t.ly].every(Number.isFinite));
  });
});

describe('tokens du ciel (docs/charte.md)', () => {
  const css = readFileSync(new URL('../../../ui/tokens.css', import.meta.url), 'utf8');
  const valeurs: Record<string, string> = { 'ciel-etoile': '#e6e8ff', 'ciel-gaz': '#8a8fb8', 'ciel-roche': '#8a7f72', 'ciel-roche-sombre': '#6b6459', 'ciel-metal': '#aab3c4', 'ciel-glace': '#bfe3f2' };
  const bloc = (debut: RegExp) => { const m = debut.exec(css); assert.ok(m, String(debut)); const i = m.index; return css.slice(i, css.indexOf('\n}', i)); };
  for (const [nom, re] of [['sombre', /:root\s*\{/], ['clair', /\[data-theme="light"\]\s*\{/]] as const) {
    it(`six tokens dans le thème ${nom}`, () => {
      const b = bloc(re);
      for (const [k, v] of Object.entries(valeurs)) assert.match(b, new RegExp(`--${k}:\\s*${v}\\s*;`), k);
    });
  }
});
