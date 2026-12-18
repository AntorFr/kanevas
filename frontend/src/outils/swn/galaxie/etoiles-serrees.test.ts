// A tight couple turns round its centre of gravity, as the reference map places it (carte-allure, systeme.html `preparer`,
// `centreDe`, its dotted rings): literal values, a neutral fixture.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { disposer, orbitesAstres, rayonAutourCompagne, rayonOrbite } from './carte-geometrie.ts';
import type { AstreSysteme, InterieurSysteme } from './types.ts';

const plan = (r: number, h: number): [number, number] => { const t = (h / 12) * 2 * Math.PI; return [r * Math.sin(t), -r * Math.cos(t)]; };
const astre = (cle: string, genre: AstreSysteme['genre'], etoile_rang: number, orbite: number, heure: number, taille: number, aspect: Record<string, unknown> = {}) =>
  ({ cle, genre, parent_cle: null, etoile_rang, type: genre === 'etoile' ? 'jaune' : 'tellurique', nom: cle, orbite, heure, taille, aspect }) as unknown as AstreSysteme;
const systeme = (astres: AstreSysteme[]): InterieurSysteme => ({ astres, formations: [], transition: 12, elements: [] }) as unknown as InterieurSysteme;
const A = astre('a', 'etoile', 0, 0, 0, 0.2);
const B = astre('b', 'etoile', 1, 4, 3, 0.1, { serree: true });
const P = astre('p', 'etoile', 2, 8, 9, 0.1);
const place = (d: ReturnType<typeof disposer>, cle: string) => { const c = d.corps.find((x) => x.cle === cle)!; return [c.x, c.y] as const; };
const proche = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) < 1e-6;

describe('couple serré', () => {
  it('le centre de gravité des deux étoiles, pondéré par leur taille, est le centre de la carte ; leur écart est l’orbite de la compagne', () => {
    const d = disposer(systeme([A, B]), plan);
    const a = place(d, 'a'), b = place(d, 'b');
    assert.ok(proche([0.2 * a[0] + 0.1 * b[0], 0.2 * a[1] + 0.1 * b[1]], [0, 0]));
    assert.ok(proche([b[0] - a[0], b[1] - a[1]], plan(rayonOrbite(4), 3)));
    assert.ok(Math.hypot(...a) > 1, 'l’étoile principale quitte le centre');
  });
  it('une compagne lointaine ne bouge pas', () => {
    const d = disposer(systeme([A, B, P]), plan);
    assert.ok(proche(place(d, 'p'), plan(rayonOrbite(8), 9)));
  });
  it('sans planète à la compagne serrée, les planètes tournent autour du centre de gravité', () => {
    const d = disposer(systeme([A, B, astre('x', 'planete', 0, 1, 6, 0.3)]), plan);
    assert.ok(proche(place(d, 'x'), plan(rayonOrbite(1), 6)));
  });
  it('si la compagne serrée a ses planètes, chaque étoile du couple porte les siennes', () => {
    const d = disposer(systeme([A, B, astre('x', 'planete', 0, 1, 6, 0.3), astre('y', 'planete', 1, 0.5, 0, 0.3)]), plan);
    const a = place(d, 'a'), b = place(d, 'b'), x = place(d, 'x'), y = place(d, 'y');
    assert.ok(proche([x[0] - a[0], x[1] - a[1]], plan(rayonOrbite(1), 6)));
    assert.ok(proche([y[0] - b[0], y[1] - b[1]], plan(rayonAutourCompagne(0.5), 0)));
  });
  it('les deux étoiles du couple ont leur anneau pointillé autour du centre, la lointaine le sien', () => {
    const d = disposer(systeme([A, B, P]), plan);
    const anneaux = orbitesAstres(d);
    const de = (cle: string) => anneaux.find((x) => x.cle === cle)!;
    assert.equal(de('a').sorte, 'serree');
    assert.equal(de('b').sorte, 'serree');
    assert.ok(Math.abs(de('a').rayon - Math.hypot(...place(d, 'a'))) < 1e-6);
    assert.ok(Math.abs(de('b').rayon - Math.hypot(...place(d, 'b'))) < 1e-6);
    assert.deepEqual([de('a').cx, de('a').cy, de('b').cx, de('b').cy], [0, 0, 0, 0]);
    assert.equal(de('p').sorte, 'compagne');
    assert.ok(Math.abs(de('p').rayon - rayonOrbite(8)) < 1e-6);
  });
  it('sans compagne serrée, rien ne bouge et l’étoile principale n’a pas d’anneau', () => {
    const d = disposer(systeme([A, P]), plan);
    assert.deepEqual(place(d, 'a'), [0, 0]);
    assert.equal(orbitesAstres(d).some((x) => x.cle === 'a'), false);
  });
});
