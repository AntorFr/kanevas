// Whole-feature test of kanevas-carte-rendu-cometes (B-116, P-27, E-23), amended by carte-allure: the comet is traced as the
// reference map traces it (systeme.html `comete`, `ellipseComete`, `orbiteComete`). Written from docs/parcours.md B-116 and
// docs/ecrans.md « Comets » — tails turned away from the star, the dust one bending to the side of the orbit already run; a
// trajectory that is a very long ellipse from its perihelion out past the transition, the star at a focus, in the sense of its
// settings. Expected values are literals checked by hand, or properties of the conic the besoin names (never recomputed with the
// code's own formula).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { U, rayonOrbite, sensDeTraine, trajectoireDeComete } from './carte-geometrie.ts';
import { traceComete } from './ciel-systeme.ts';

const O = { x: 0, y: 0 };
const dist = (p: number[], c = O) => Math.hypot(p[0]! - c.x, p[1]! - c.y);
const aux = (points: number[][], ref: number[]) => Math.min(...points.map((p) => Math.hypot(p[0]! - ref[0]!, p[1]! - ref[1]!)));
/** Distance of a point to the polyline (segment by segment). */
const aLaLigne = (points: number[][], ref: number[]) => Math.min(...points.slice(1).map((b, i) => {
  const a = points[i]!, vx = b[0]! - a[0]!, vy = b[1]! - a[1]!, l2 = vx * vx + vy * vy;
  const t = l2 === 0 ? 0 : Math.min(1, Math.max(0, ((ref[0]! - a[0]!) * vx + (ref[1]! - a[1]!) * vy) / l2));
  return Math.hypot(ref[0]! - a[0]! - t * vx, ref[1]! - a[1]! - t * vy);
}));
/** The direction star → comet, unit. */
const depuis = (k: { x: number; y: number }, e = O): [number, number] => { const d = Math.hypot(k.x - e.x, k.y - e.y); return [(k.x - e.x) / d, (k.y - e.y) / d]; };

describe('B-116 les queues d’une comète sont à l’opposé de l’étoile', () => {
  it('comète à l’est de l’étoile : la queue de gaz file droit vers l’est ; au nord : vers le haut ; au sud-ouest : vers (−0,6 ; 0,8)', () => {
    for (const [k, attendu] of [[{ x: 3 * U, y: 0 }, [1, 0]], [{ x: 0, y: -2 * U }, [0, -1]], [{ x: -3, y: 4 }, [-0.6, 0.8]]] as const) {
      const [ux, uy] = depuis(k);
      const t = traceComete(100, 100, ux, uy, 1, undefined, 1);
      const [bx, by] = t.gaz.bout, l = Math.hypot(bx - 100, by - 100);
      assert.ok(Math.abs((bx - 100) / l - attendu[0]) < 1e-9 && Math.abs((by - 100) / l - attendu[1]) < 1e-9, `${bx}, ${by}`);
    }
  });

  it('la queue de poussière part du même côté, courbée d’un côté puis de l’autre selon le côté de la traîne', () => {
    const a = traceComete(0, 0, 1, 0, 1, undefined, 1), b = traceComete(0, 0, 1, 0, -1, undefined, 1);
    assert.ok(a.poussiere.bout[0] > 0 && b.poussiere.bout[0] > 0, 'vers l’est');
    assert.ok(a.poussiere.bout[1] > 0 && b.poussiere.bout[1] < 0, 'courbées de part et d’autre de l’axe');
  });

  it('une comète demandée plus longue (longueur 1) a des queues plus longues qu’une courte (0,1)', () => {
    assert.ok(traceComete(0, 0, 1, 0, 1, { longueur: 1 }, 1).gaz.bout[0] > traceComete(0, 0, 1, 0, 1, { longueur: 0.1 }, 1).gaz.bout[0]);
  });

  it('la poussière traîne du côté de l’orbite déjà parcourue : la comète tourne dans le sens horaire', () => {
    // At 3 h, running clockwise, the comet goes down the screen (+y): its dust lags up, on the side −n = (0, −1).
    const k = { x: rayonOrbite(6), y: 0, orbite: 6, heure: 3, aspect: { perihelie: 1 } };
    const [ux, uy] = depuis(k);
    const t = traceComete(0, 0, ux, uy, sensDeTraine(k, O, 12, false, ux, uy), undefined, 1);
    assert.ok(t.poussiere.bout[1] < 0, `${t.poussiere.bout}`);
  });
});

describe('B-116 la trajectoire d’une comète est une ellipse très allongée depuis son périhélie, l’étoile à un foyer', () => {
  const comete = (heure: number, sens?: number, perihelie?: number) => ({
    x: rayonOrbite(6) * Math.sin((heure / 12) * 2 * Math.PI), y: -rayonOrbite(6) * Math.cos((heure / 12) * 2 * Math.PI), orbite: 6, heure,
    aspect: { ...(perihelie === undefined ? {} : { perihelie }), ...(sens === undefined ? {} : { sens }) },
  });

  it('elle passe par la comète et son point le plus proche de l’étoile est au périhélie demandé (1 unité : 1,5·U sur la carte)', () => {
    const c = comete(3, 1, 1);
    const { points } = trajectoireDeComete(c, O, 12);
    assert.ok(aLaLigne(points, [c.x, c.y]) < 1, `la ligne passe à ${aLaLigne(points, [c.x, c.y])} px de la comète`);
    const mini = Math.min(...points.map((p) => dist(p)));
    assert.ok(Math.abs(mini - 1.5 * U) < 0.01 * U, `périhélie ${mini} px, attendu ${1.5 * U}`);
  });

  it('elle file au-delà de la transition : ses bouts à 1,2 unité plus loin (transition 12 : 13,2 unités, 13,7·U sur la carte)', () => {
    const { points } = trajectoireDeComete(comete(3, 1, 1), O, 12);
    const maxi = Math.max(...points.map((p) => dist(p)));
    assert.ok(Math.abs(maxi - 13.7 * U) < 0.01 * U, `plus loin ${maxi / U} U`);
  });

  it('l’étoile est à un foyer : la ligne est symétrique de part et d’autre de l’axe étoile–périhélie', () => {
    const { points } = trajectoireDeComete(comete(3, 1, 1), O, 12);
    const peri = points.reduce((a, p) => (dist(p) < dist(a) ? p : a));
    const ux = peri[0]! / dist(peri), uy = peri[1]! / dist(peri);
    for (const p of points.filter((q) => dist(q) < 6 * U)) {
      const t = p[0]! * ux + p[1]! * uy;
      const miroir = [2 * t * ux - p[0]!, 2 * t * uy - p[1]!];
      assert.ok(aux(points, miroir) < 0.08 * dist(p) + 2, `le miroir de (${p}) est à ${aux(points, miroir)} px de la ligne`);
    }
    const loin = points.reduce((a, p) => (dist(p) > dist(a) ? p : a));
    assert.ok(dist(loin) > 5 * dist(peri), 'un foyer, pas le centre');
  });

  it('un périhélie plus grand (2 unités) éloigne le point le plus proche à 2,5·U', () => {
    const { points } = trajectoireDeComete(comete(3, 1, 2), O, 12);
    const mini = Math.min(...points.map((p) => dist(p)));
    assert.ok(Math.abs(mini - 2.5 * U) < 0.02 * U, `périhélie ${mini / U} U`);
  });

  it('le sens −1 donne la ligne symétrique de celle du sens +1 par rapport à l’axe étoile–comète, et les deux passent par la comète', () => {
    const plus = comete(3, 1, 1), moins = comete(3, -1, 1);
    const p = trajectoireDeComete(plus, O, 12).points, m = trajectoireDeComete(moins, O, 12).points;
    assert.ok(aLaLigne(p, [plus.x, plus.y]) < 1 && aLaLigne(m, [moins.x, moins.y]) < 1, 'les deux passent par la comète');
    const ux = plus.x / dist([plus.x, plus.y]), uy = plus.y / dist([plus.x, plus.y]);
    let differentes = 0;
    for (const q of p.filter((s) => dist(s) < 6 * U)) {
      const t = q[0]! * ux + q[1]! * uy;
      const miroir = [2 * t * ux - q[0]!, 2 * t * uy - q[1]!];
      assert.ok(aux(m, miroir) < 0.08 * dist(q) + 2, `le miroir de (${q}) est à ${aux(m, miroir)} px de la ligne du sens −1`);
      if (aux(m, q) > 0.2 * U) differentes++;
    }
    assert.ok(differentes > 10, 'les deux sens ne dessinent pas la même ligne');
  });

  it('un périhélie absent, nul ou plus grand que l’orbite donne tout de même une ligne finie, jamais sur l’étoile', () => {
    for (const peri of [undefined, 0, 99]) {
      const c = comete(3, 1, peri);
      const { points } = trajectoireDeComete(c, O, 12);
      assert.ok(aLaLigne(points, [c.x, c.y]) < 1, `périhélie ${peri} : passe par la comète`);
      assert.ok(points.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])), `périhélie ${peri} : tout est fini`);
      assert.ok(Math.min(...points.map((p) => dist(p))) > 0, `périhélie ${peri} : jamais sur l’étoile`);
    }
  });

  it('une comète sur son étoile (orbite 0) donne une ligne finie', () => {
    const { points } = trajectoireDeComete({ x: 0, y: 0, orbite: 0, heure: 0, aspect: { perihelie: 1 } }, O, 12);
    assert.ok(points.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])));
  });
});
