// Belts over part of their ring, and zones round a companion, as the reference map draws them (carte-allure, systeme.html
// `anneau`, `centreDe`, `rOrb(o, k)`): literal values, a neutral fixture.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { arcDeCeinture, disposer, formationAuPoint, rayonAutourCompagne, rayonOrbite, U } from './carte-geometrie.ts';
import { rochersDeCeinture } from './ciel-systeme.ts';
import type { AstreSysteme, FormationSysteme, InterieurSysteme } from './types.ts';

// 12 at the top, clockwise, as the core's plan.
const plan = (r: number, h: number): [number, number] => { const t = (h / 12) * 2 * Math.PI; return [r * Math.sin(t), -r * Math.cos(t)]; };
const heureDe = (x: number, y: number) => ((Math.atan2(x, -y) / (Math.PI / 6)) + 12) % 12;
const formation = (cle: string, forme: 'anneau' | 'nuage', parametres: Record<string, unknown>, etoile_rang = 0) =>
  ({ cle, forme, nom: null, parametres, etoile_rang }) as FormationSysteme;
const astre = (cle: string, genre: AstreSysteme['genre'], etoile_rang: number, orbite: number, heure: number) =>
  ({ cle, genre, parent_cle: null, etoile_rang, type: genre === 'etoile' ? 'jaune' : 'tellurique', nom: cle, orbite, heure, taille: 0.5 }) as unknown as AstreSysteme;
const systeme = (formations: FormationSysteme[]): InterieurSysteme =>
  ({ astres: [astre('e0', 'etoile', 0, 0, 0), astre('e1', 'etoile', 1, 9, 3)], formations, transition: 12, elements: [] }) as unknown as InterieurSysteme;

describe('arcDeCeinture', () => {
  it('sans arc, tout l’anneau', () => {
    assert.deepEqual(arcDeCeinture(formation('a', 'anneau', { de: 2, a: 3 })), [0, 12]);
    assert.deepEqual(arcDeCeinture(formation('a', 'anneau', { de: 2, a: 3, arc: [1] })), [0, 12]);
    assert.deepEqual(arcDeCeinture(formation('a', 'anneau', { de: 2, a: 3, arc: ['1', 4] })), [0, 12]);
  });
  it('de l’heure de début à l’heure de fin, en passant par 12 h si besoin', () => {
    assert.deepEqual(arcDeCeinture(formation('a', 'anneau', { de: 2, a: 3, arc: [2, 5] })), [2, 3]);
    assert.deepEqual(arcDeCeinture(formation('a', 'anneau', { de: 2, a: 3, arc: [10, 2] })), [10, 4]);
  });
});

describe('rochersDeCeinture sur un arc', () => {
  it('chaque rocher est entre l’heure de début et l’heure de fin, et il y en a moins que sur l’anneau entier', () => {
    const arc = rochersDeCeinture(formation('b', 'anneau', { de: 2, a: 3, arc: [2, 5] }), plan);
    const plein = rochersDeCeinture(formation('b', 'anneau', { de: 2, a: 3 }), plan);
    assert.ok(arc.length > 50, `${arc.length} rochers`);
    for (const r of arc) { const h = heureDe(r.x, r.y); assert.ok(h >= 2 - 1e-9 && h <= 5 + 1e-9, `heure ${h}`); }
    assert.ok(arc.length < plein.length * 0.4, `${arc.length} sur l’arc, ${plein.length} sur l’anneau`);
  });
  it('un arc qui passe par 12 h ne couvre pas 6 h', () => {
    for (const r of rochersDeCeinture(formation('c', 'anneau', { de: 2, a: 3, arc: [10, 2] }), plan)) {
      const h = heureDe(r.x, r.y);
      assert.ok(h >= 10 - 1e-9 || h <= 2 + 1e-9, `heure ${h}`);
    }
  });
});

describe('zones autour d’une étoile compagne', () => {
  const compagne = plan(rayonOrbite(9), 3);
  it('la ceinture tourne autour de la compagne, à l’échelle linéaire', () => {
    const d = disposer(systeme([formation('z', 'anneau', { de: 1, a: 1.5 }, 1)]), plan);
    const z = d.zones[0]!;
    assert.deepEqual(z.centre, compagne);
    assert.equal(z.compagne, true);
    const rocs = rochersDeCeinture(z.formation, plan, z);
    for (const r of rocs) {
      const o = Math.hypot(r.x - compagne[0], r.y - compagne[1]) / U;
      assert.ok(o > 0.5 && o < 2, `orbite autour de la compagne ${o}`);
    }
    assert.ok(d.etendue >= Math.hypot(...compagne) + rayonAutourCompagne(1.5), 'l’étendue la contient');
  });
  it('un clic à 1,2 orbite de la compagne la touche, à 1,2 orbite de l’étoile principale non', () => {
    const d = disposer(systeme([formation('z', 'anneau', { de: 1, a: 1.5 }, 1)]), plan);
    assert.equal(formationAuPoint(d.zones, [compagne[0] + 1.2 * U, compagne[1]], plan)?.cle, 'z');
    assert.equal(formationAuPoint(d.zones, [rayonOrbite(1.2), 0], plan), null);
  });
  it('le nuage d’une compagne est autour d’elle', () => {
    const d = disposer(systeme([formation('n', 'nuage', { centres: [[1, 6, 0.5]] }, 1)]), plan);
    const z = d.zones[0]!;
    const [x, y] = plan(rayonAutourCompagne(1), 6);
    assert.deepEqual(z.ancre, [x + compagne[0], y + compagne[1]]);
    assert.equal(formationAuPoint(d.zones, [x + compagne[0], y + compagne[1]], plan)?.cle, 'n');
  });
  it('un rang sans étoile garde l’étoile principale', () => {
    const d = disposer(systeme([formation('z', 'anneau', { de: 1, a: 1.5 }, 4)]), plan);
    assert.deepEqual(d.zones[0]!.centre, [0, 0]);
    assert.equal(d.zones[0]!.compagne, false);
  });
});
