// Comet trajectory and tail side, pure (AD-cometes-2, amended by carte-allure: the reference map's ellipse, systeme.html
// `ellipseComete` / `orbiteComete` / `traine`), on literal values; and the `--ciel-or` token (B-116).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { U, orbiteDepuisRayon, rayonAutourCompagne, rayonOrbite, sensDeTraine, trajectoireDeComete } from './carte-geometrie.ts';

const O = { x: 0, y: 0 };
const proche = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
/** World place of a comet where the map puts it: `rayonOrbite(orbite)` and the clock `heure` (12 at the top, clockwise). */
const placeDe = (orbite: number, heure: number) => {
  const t = (heure / 12) * 2 * Math.PI, r = rayonOrbite(orbite);
  return { x: r * Math.sin(t), y: -r * Math.cos(t) };
};
const comete = (orbite: number, heure: number, aspect?: Record<string, unknown>) => ({ ...placeDe(orbite, heure), orbite, heure, aspect });
const distanceAuSegment = (p: [number, number], a: [number, number], b: [number, number]) => {
  const vx = b[0] - a[0], vy = b[1] - a[1];
  const l2 = vx * vx + vy * vy;
  const t = l2 === 0 ? 0 : Math.min(1, Math.max(0, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l2));
  return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy);
};
const distanceALaLigne = (p: [number, number], pts: [number, number][]) =>
  Math.min(...pts.slice(1).map((b, i) => distanceAuSegment(p, pts[i]!, b)));
/** Bearing of a point seen from `c`, in radians, 12 at the top, clockwise. */
const cap = (p: [number, number], c = O) => Math.atan2(p[0] - c.x, -(p[1] - c.y));

describe('trajectoireDeComete : l’ellipse de la carte de référence', () => {
  // Orbit 8 at 3 h, perihelion 1, transition 12: q = 1, Q = 4 × 12 = 48 (orbit units).
  const c = comete(8, 3, { perihelie: 1 });
  const { points } = trajectoireDeComete(c, O, 12);
  const q = 1, Q = 48;

  it('121 points, tous finis', () => {
    assert.equal(points.length, 121);
    for (const p of points) assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]));
  });
  it('le point du milieu est le périhélie, à rayonOrbite(1) = 1,5·U de l’étoile, le plus proche de la ligne', () => {
    proche(Math.hypot(...points[60]!), 1.5 * U, 1e-6);
    for (const p of points) assert.ok(Math.hypot(...p) >= 1.5 * U - 1e-6);
  });
  it('en unités d’orbite, chaque point est sur la conique de périhélie q et d’aphélie Q, l’étoile au foyer', () => {
    const peri = cap(points[60]!);
    for (const p of points) {
      const o = orbiteDepuisRayon(Math.hypot(...p)), v = cap(p) - peri;
      proche(1 / o, (Q + q + (Q - q) * Math.cos(v)) / (2 * q * Q), 1e-9);
    }
  });
  it('les deux bouts sont à 1,2 unité au-delà de la transition : rayonOrbite(13,2) = 13,7·U', () => {
    proche(Math.hypot(...points[0]!), 13.7 * U, 1e-6);
    proche(Math.hypot(...points[120]!), 13.7 * U, 1e-6);
  });
  it('la ligne passe par la comète, posée à son orbite et à son heure (au pixel près)', () => {
    assert.ok(distanceALaLigne([c.x, c.y], points) < 1);
  });
  it('sens −1 : l’image miroir par rapport à l’axe étoile–comète, qui passe aussi par la comète', () => {
    const m = trajectoireDeComete(comete(8, 3, { perihelie: 1, sens: -1 }), O, 12).points;
    // the comet is at 3 h, due east: the mirror axis is the x axis
    for (const p of points) assert.ok(distanceALaLigne([p[0], -p[1]], m) < 0.05, 'un point du miroir hors de la ligne');
    assert.ok(distanceALaLigne([c.x, c.y], m) < 1);
    assert.ok(Math.hypot(m[60]![0] - points[60]![0], m[60]![1] - points[60]![1]) > 1, 'les deux périhélies ne se confondent pas');
  });
  it('un périhélie plus grand que l’orbite vaut l’orbite : la comète est à son périhélie', () => {
    const k = comete(3, 7, { perihelie: 20 });
    const t = trajectoireDeComete(k, O, 12).points;
    proche(t[60]![0], k.x, 1e-4); proche(t[60]![1], k.y, 1e-4);
  });
  it('l’étoile n’est pas forcément à l’origine : la ligne est translatée', () => {
    const t = trajectoireDeComete({ ...c, x: c.x + 100, y: c.y - 50 }, { x: 100, y: -50 }, 12).points;
    for (let i = 0; i < points.length; i++) { proche(t[i]![0], points[i]![0] + 100, 1e-6); proche(t[i]![1], points[i]![1] - 50, 1e-6); }
  });
  it('autour d’une compagne, les distances suivent son échelle linéaire : le périhélie à rayonAutourCompagne(1) = U', () => {
    const t = trajectoireDeComete({ x: 0, y: 0, orbite: 2, heure: 5, aspect: { perihelie: 1 } }, O, 3, true).points;
    proche(Math.hypot(...t[60]!), rayonAutourCompagne(1), 1e-6);
    proche(Math.hypot(...t[0]!), rayonAutourCompagne(4.2), 1e-6);
  });

  const cas: [string, Record<string, unknown> | undefined, number][] = [
    ['périhélie absent', {}, 8], ['aspect absent', undefined, 8], ['périhélie nul', { perihelie: 0 }, 8],
    ['périhélie négatif', { perihelie: -3 }, 8], ['périhélie non numérique', { perihelie: 'x' }, 8], ['périhélie NaN', { perihelie: Number.NaN }, 8],
    ['orbite 0,05', { perihelie: 1 }, 0.05],
  ];
  for (const [nom, aspect, orbite] of cas) for (const sens of [1, -1]) {
    it(`${nom}, sens ${sens} : une ligne finie, jamais sur l’étoile`, () => {
      const t = trajectoireDeComete(comete(orbite, 7, { ...aspect, sens }), O, 12).points;
      for (const p of t) assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]), 'NaN');
      assert.ok(Math.min(...t.map((p) => Math.hypot(...p))) > 0);
    });
  }
  it('orbite 0 ou absente, transition petite : pas de NaN', () => {
    for (const cm of [comete(0, 0), { x: 0, y: 0 }, { x: 0, y: 0, orbite: Number.NaN, heure: Number.NaN }]) {
      for (const r of [12, 0.5]) for (const p of trajectoireDeComete(cm, O, r).points) assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]));
    }
  });
  it('est pure : deux appels donnent la même ligne', () => {
    assert.deepEqual(trajectoireDeComete(c, O, 12), trajectoireDeComete(c, O, 12));
  });
});

describe('trajectoireDeComete : la ligne passe par la comète, périhélie et orbite hors de l’ordinaire compris', () => {
  // A nil or negative perihelion is raised to 0.01: that ellipse is so flat that its 121 points cut 1.21 px inside the curve.
  const cas: [string, Record<string, unknown> | undefined, number, number, number][] = [
    ['périhélie absent', {}, 8, 7, 1], ['aspect absent', undefined, 8, 7, 1], ['périhélie nul', { perihelie: 0 }, 8, 7, 1.5],
    ['périhélie négatif', { perihelie: -3 }, 8, 7, 1.5], ['périhélie non numérique', { perihelie: 'x' }, 8, 7, 1],
    ['périhélie NaN', { perihelie: Number.NaN }, 8, 7, 1], ['périhélie = orbite', { perihelie: 8 }, 8, 7, 1],
    ['périhélie minimal', { perihelie: 0.1 }, 8, 7, 1], ['orbite 0,05', { perihelie: 1 }, 0.05, 7, 1],
    ['orbite 0,5', { perihelie: 0.3 }, 0.5, 9, 1], ['orbite 6', { perihelie: 1 }, 6, 3, 1],
  ];
  for (const [nom, aspect, orbite, heure, tolerance] of cas) for (const sens of [1, -1]) {
    it(`${nom}, sens ${sens}`, () => {
      const cm = comete(orbite, heure, { ...aspect, sens });
      const d = distanceALaLigne([cm.x, cm.y], trajectoireDeComete(cm, O, 12).points);
      assert.ok(d < tolerance, `la comète hors de sa ligne : ${d}`);
    });
  }
});

describe('sensDeTraine : la poussière traîne du côté de l’orbite déjà parcourue', () => {
  const unitaire = (k: { x: number; y: number }, e = O) => { const d = Math.hypot(k.x - e.x, k.y - e.y); return [(k.x - e.x) / d, (k.y - e.y) / d] as const; };
  it('sans périhélie, +1', () => {
    const k = comete(5, 2);
    assert.equal(sensDeTraine(k, O, 12, false, ...unitaire(k)), 1);
  });
  it('avec un périhélie, la comète tourne dans le sens horaire : −1 à toute heure, dans les deux sens, autour d’une compagne aussi', () => {
    for (const heure of [0, 3, 5, 8, 11]) for (const sens of [1, -1]) {
      const k = comete(6, heure, { perihelie: 1, sens });
      assert.equal(sensDeTraine(k, O, 12, false, ...unitaire(k)), -1, `${heure} h, sens ${sens}`);
      const s1 = { x: 200, y: -80 }, t = (heure / 12) * 2 * Math.PI;
      const kc = { x: s1.x + 2 * U * Math.sin(t), y: s1.y - 2 * U * Math.cos(t), orbite: 2, heure, aspect: { perihelie: 0.5, sens } };
      assert.equal(sensDeTraine(kc, s1, 3, true, ...unitaire(kc, s1)), -1, `compagne, ${heure} h, sens ${sens}`);
    }
  });
});

describe('orbiteDepuisRayon', () => {
  it('rend l’orbite d’un rayon de rayonOrbite, sous 1 comme au-delà', () => {
    for (const o of [0.2, 0.9, 1, 3, 12.5]) proche(orbiteDepuisRayon(rayonOrbite(o)), o, 1e-12);
  });
});

describe('token --ciel-or', () => {
  it('est déclaré dans les deux blocs de tokens.css, à #f2c36b', () => {
    const css = readFileSync(new URL('../../../ui/tokens.css', import.meta.url), 'utf8');
    const lignes = css.match(/--ciel-or:\s*#f2c36b\s*;/gi) ?? [];
    assert.equal(lignes.length, 2);
  });
});
