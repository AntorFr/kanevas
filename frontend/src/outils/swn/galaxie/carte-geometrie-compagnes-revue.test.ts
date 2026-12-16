// Companion centres, moon hours and mark sizes (B-115, B-122), pure, on literal values.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { disposer, dimensionsCorps, orbitesAstres, placeDepuisPointCompagne, rayonAutourCompagne, rayonOrbite, ecartsOrbites, trajectoireDeComete, type Plan } from './carte-geometrie.ts';
import type { AstreSysteme, InterieurSysteme } from './types';

const plan: Plan = (r, h) => { const t = (h / 12) * 2 * Math.PI; return [r * Math.sin(t), -r * Math.cos(t)]; };
const astre = (p: Partial<AstreSysteme> & { cle: string }): AstreSysteme => ({
  genre: 'planete', parent_cle: null, etoile_rang: 0, type: 'tellurique', nom: p.cle, orbite: 1, heure: 0, taille: 0.2, ...p,
});
const sys = (astres: AstreSysteme[]): InterieurSysteme => ({ q: 0, r: 0, nom: null, etat: 'defini', astres, formations: [] });
const base = () => [
  astre({ cle: 'S0', genre: 'etoile', type: 'naine', orbite: null, taille: 0.5 }),
  astre({ cle: 'S1', genre: 'etoile', etoile_rang: 1, type: 'naine', orbite: 6, heure: 3, taille: 0.4 }),
  astre({ cle: 'P0', orbite: 2, heure: 6 }),
  astre({ cle: 'P1', etoile_rang: 1, orbite: 2, heure: 6 }),
];
const de = (d: ReturnType<typeof disposer>, cle: string) => d.corps.find((c) => c.cle === cle)!;
const proche = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≉ ${b}`);

describe('centre d\'une planète de compagne', () => {
  it('une planète de rang 1 est à sa distance de la compagne, pas de l\'étoile principale', () => {
    const d = disposer(sys(base()), plan);
    const s1 = de(d, 'S1'), p1 = de(d, 'P1'), p0 = de(d, 'P0');
    // round a companion the scale is linear, as the reference map draws it (amended by carte-allure)
    proche(Math.hypot(p1.x - s1.x, p1.y - s1.y), rayonAutourCompagne(2));
    proche(Math.hypot(p0.x, p0.y), rayonOrbite(2));
    assert.ok(Math.abs(p1.x - p0.x) > 1);
  });
  it('la compagne reste à sa place autour de l\'étoile principale', () => {
    const s1 = de(disposer(sys(base()), plan), 'S1');
    proche(Math.hypot(s1.x, s1.y), rayonOrbite(6));
  });
  it('un rang sans étoile retombe sur l\'étoile principale', () => {
    const d = disposer(sys([...base(), astre({ cle: 'P9', etoile_rang: 5, orbite: 2, heure: 6 })]), plan);
    const p = de(d, 'P9');
    proche(Math.hypot(p.x, p.y), rayonOrbite(2));
  });
  it('le tracé d\'une planète de compagne est centré sur la compagne', () => {
    const d = disposer(sys(base()), plan);
    const o = orbitesAstres(d).find((a) => a.cle === 'P1')!;
    const s1 = de(d, 'S1');
    proche(o.cx, s1.x); proche(o.cy, s1.y); proche(o.rayon, rayonAutourCompagne(2));
  });
  it('le tracé de la compagne elle-même reste centré sur l\'étoile principale', () => {
    const d = disposer(sys(base()), plan);
    const o = orbitesAstres(d).find((a) => a.cle === 'S1');
    if (o) { proche(o.cx, 0); proche(o.cy, 0); proche(o.rayon, rayonOrbite(6)); }
  });
});

describe('lunes', () => {
  const avecLunes = () => [...base(),
    astre({ cle: 'L3', genre: 'lune', parent_cle: 'P1', type: 'gazeuse', orbite: null, heure: 3, taille: 0.05 }),
    astre({ cle: 'L9', genre: 'lune', parent_cle: 'P1', type: 'tellurique', orbite: null, heure: 9, taille: 0.05 })];
  it('heure 3 à droite, heure 9 à gauche de la planète', () => {
    const d = disposer(sys(avecLunes()), plan);
    const p = de(d, 'P1');
    assert.ok(de(d, 'L3').x > p.x); proche(de(d, 'L3').y, p.y);
    assert.ok(de(d, 'L9').x < p.x); proche(de(d, 'L9').y, p.y);
  });
  it('rangs 0 et 1 sur deux cercles distincts', () => {
    const d = disposer(sys(avecLunes()), plan);
    const p = de(d, 'P1');
    const r3 = Math.hypot(de(d, 'L3').x - p.x, de(d, 'L3').y - p.y), r9 = Math.hypot(de(d, 'L9').x - p.x, de(d, 'L9').y - p.y);
    assert.ok(Math.abs(r3 - r9) > 1);
  });
  it('la marque d\'une lune ne dépasse pas le quart de sa planète, même énorme', () => {
    const a = [...base(), astre({ cle: 'L', genre: 'lune', parent_cle: 'P1', orbite: null, heure: 3, taille: 5 })];
    a[3] = astre({ cle: 'P1', etoile_rang: 1, orbite: 2, heure: 6, taille: 0.5 });
    for (const ajuste of [0.5, 1, 2]) {
      const dm = dimensionsCorps(disposer(sys(a), plan).corps, ajuste);
      assert.ok(dm.get('L')!.rayon <= dm.get('P1')!.rayon / 4 + 1e-9, `ajuste ${ajuste}`);
    }
  });
  it('une petite lune garde son propre dessin', () => {
    const a = [...base(), astre({ cle: 'L', genre: 'lune', parent_cle: 'P1', orbite: null, heure: 3, taille: 0.001 })];
    a[3] = astre({ cle: 'P1', etoile_rang: 1, orbite: 2, heure: 6, taille: 0.5 });
    const dm = dimensionsCorps(disposer(sys(a), plan).corps, 1);
    assert.ok(dm.get('L')!.rayon <= dm.get('P1')!.rayon / 4);
  });
});

describe('écarts d\'orbite par étoile', () => {
  it('une planète de compagne n\'a pas pour voisine une planète de l\'étoile principale', () => {
    const a = [astre({ cle: 'S0', genre: 'etoile', orbite: null }),
      astre({ cle: 'S1', genre: 'etoile', etoile_rang: 1, orbite: 8, heure: 3 }),
      astre({ cle: 'A', orbite: 2 }), astre({ cle: 'B', orbite: 2.05, etoile_rang: 1 })];
    const e = ecartsOrbites(disposer(sys(a), plan).corps);
    assert.ok(e.get('B')! > e.get('A')! * 0 + 0.5 * 44, `B ${e.get('B')}`);
  });
});

describe('l’échelle autour d’une compagne (carte-allure)', () => {
  it('une orbite courte de compagne n’est pas étirée : 0,6 donne 0,6 U, quand l’étoile principale en donne 1,5 fois plus', () => {
    const d = disposer(sys([...base(), astre({ cle: 'P2', etoile_rang: 1, orbite: 0.6, heure: 0 }), astre({ cle: 'P3', orbite: 0.6, heure: 0 })]), plan);
    const s1 = de(d, 'S1'), p2 = de(d, 'P2'), p3 = de(d, 'P3');
    proche(Math.hypot(p2.x - s1.x, p2.y - s1.y), 0.6 * 44);
    proche(Math.hypot(p3.x, p3.y), rayonOrbite(0.6));
    proche(rayonOrbite(0.6) / Math.hypot(p2.x - s1.x, p2.y - s1.y), 1.5);
  });
  it('déposer une planète de compagne à l’endroit où elle est dessinée rend son orbite et son heure', () => {
    const d = disposer(sys(base()), plan);
    const s1 = de(d, 'S1'), p1 = de(d, 'P1');
    const place = placeDepuisPointCompagne(p1.x - s1.x, p1.y - s1.y);
    proche(place.orbite, 2); proche(place.heure, 6);
  });
  it('le trajet d’une comète de compagne passe par la comète', () => {
    const d = disposer(sys([...base(), astre({ cle: 'K1', genre: 'comete', etoile_rang: 1, orbite: 1.2, heure: 4 })]), plan);
    const s1 = de(d, 'S1'), k = de(d, 'K1');
    const { points } = trajectoireDeComete({ x: k.x, y: k.y, orbite: 1.2, heure: 4 }, s1, 3, true);
    assert.ok(points.some(([x, y]) => Math.hypot(x - k.x, y - k.y) < 1e-6), 'la comète est sur son trajet');
  });
});
