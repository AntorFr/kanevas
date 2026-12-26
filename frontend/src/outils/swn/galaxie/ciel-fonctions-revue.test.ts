// The pure sky of a system (AD-ciel-3, B-115) and its six tokens, on literal values. The starfield, belt and cloud functions went
// with carte-allure, which draws them as the reference map does (ciel-systeme.ts, tested there).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { U, reperesReference } from './carte-geometrie.ts';

const proche = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-5, `${a} ≉ ${b}`);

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
  const bloc = (debut: RegExp) => { const m = css.match(debut); assert.ok(m, String(debut)); const i = m.index; return css.slice(i, css.indexOf('\n}', i)); };
  for (const [nom, re] of [['sombre', /:root\s*\{/], ['clair', /\[data-theme="light"\]\s*\{/]] as const) {
    it(`six tokens dans le thème ${nom}`, () => {
      const b = bloc(re);
      for (const [k, v] of Object.entries(valeurs)) assert.match(b, new RegExp(`--${k}:\\s*${v}\\s*;`), k);
    });
  }
});
