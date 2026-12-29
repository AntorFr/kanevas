import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Recomputes the contrast table of docs/charte.md from tokens.css. Expected thresholds are the
// WCAG 2.2 AA ones written in the charte (4.5 text, 3 non-text); ratios are computed here.
const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

function bloc(selecteur: string): Record<string, string> {
  const debut = css.indexOf(selecteur + ' {');
  assert.ok(debut >= 0, `bloc ${selecteur} absent de tokens.css`);
  const corps = css.slice(css.indexOf('{', debut) + 1, css.indexOf('}', debut));
  const out: Record<string, string> = {};
  for (const m of corps.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}
const sombre = bloc(':root');
const clair = { ...sombre, ...bloc(':root[data-theme="light"]') };

type Rgba = [number, number, number, number];
function couleur(v: string): Rgba {
  let m = v.match(/^#([0-9a-f]{6})$/i);
  if (m) {
    const n = parseInt(m[1]!, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  m = v.match(/^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)$/);
  assert.ok(m, `couleur illisible : ${v}`);
  return [+m[1]!, +m[2]!, +m[3]!, +m[4]!];
}
function sur(avant: Rgba, fond: Rgba): Rgba {
  const a = avant[3];
  return [0, 1, 2].map((i) => avant[i]! * a + fond[i]! * (1 - a)).concat(1) as Rgba;
}
function lum([r, g, b]: Rgba): number {
  const l = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * l[0]! + 0.7152 * l[1]! + 0.0722 * l[2]!;
}
function ratio(a: Rgba, b: Rgba): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

// [foreground, background, background composited over, threshold]
const paires: [string, string, string | null, number][] = [
  ['texte', 'surface', null, 4.5],
  ['texte-2', 'surface', null, 4.5],
  ['texte-3', 'surface', null, 4.5],
  ['texte-3', 'surface-2', null, 4.5],
  ['texte-3', 'fond', null, 4.5],
  ['texte-3', 'fond-lateral', null, 4.5],
  ['sur-accent', 'accent', null, 4.5],
  ['accent-texte', 'surface', null, 4.5],
  ['accent-texte', 'accent-fond', 'surface', 4.5],
  ['mj', 'surface', null, 4.5],
  ['mj', 'mj-fond', 'surface', 4.5],
  ['mj', 'mj-fond', 'surface-2', 4.5], // `mj` Button on a dialog or panel, checked amber segment
  ['mj', 'mj-fond', 'fond', 4.5], // `mj` Button on the page (« Système » trigger)
  ['mj', 'surface-2', null, 4.5], // `mj` text on the neutral badge
  ['table', 'surface', null, 4.5],
  ['table', 'table-fond', 'surface', 4.5],
  ['danger', 'surface', null, 4.5],
  ['danger', 'danger-fond', 'surface', 4.5],
  ['danger', 'danger-fond', 'surface-2', 4.5],
  ['accent-texte', 'accent-fond', 'surface-2', 4.5],
  ['bord-champ', 'surface-2', null, 3],
  ['bord-champ', 'surface', null, 3],
  ['focus', 'fond', null, 3],
  // The five shared components of E-24 (onglets, curseur, champ couleur, liste de choix, barre d'application)
  ['texte', 'fond', null, 4.5], // active and hovered tab, Curseur label, on the page
  ['texte-2', 'fond', null, 4.5], // the value written beside the Curseur label, on the page
  ['texte-3', 'surface-3', null, 3], // thumbnail glyph (decorative, non-text) of the selected row of ListeChoix
  ['texte', 'surface-2', null, 4.5], // hovered and selected row of ListeChoix
  ['accent', 'fond', null, 3], // active tab rule, Curseur fill and thumb ring, on the page
  ['accent', 'surface', null, 3], // the same on a panel
  ['accent', 'surface-2', null, 3], // selected row rule of ListeChoix
  ['bord-champ', 'fond', null, 3], // Curseur track and colour swatch outline, on the page
  ['bord-champ', 'surface-3', null, 3], // swatch outline against its hatched empty state
  ['danger', 'fond', null, 4.5], // « Erreur : » of Curseur and ChampCouleur, on the page
  ['focus', 'surface', null, 3], // focus ring on the apply bar and the list
  ['focus', 'surface-2', null, 3], // focus ring on a hovered or selected row
  ['texte', 'surface', null, 4.5], // « Rien à appliquer. » / count sentence of BarreApplication
  ['texte-2', 'surface', null, 4.5], // its detail line
];

for (const [nom, theme] of [['sombre', sombre], ['clair', clair]] as const) {
  for (const [av, ar, dessus, seuil] of paires) {
    test(`contraste ${nom} : --${av} sur --${ar}${dessus ? ` (sur --${dessus})` : ''} ≥ ${seuil}`, () => {
      let fond = couleur(theme[ar]!);
      if (dessus) fond = sur(fond, couleur(theme[dessus]!));
      const r = ratio(sur(couleur(theme[av]!), fond), fond);
      assert.ok(r >= seuil, `${r.toFixed(2)} < ${seuil}`);
    });
  }
}

test('contraste : le calcul sait échouer (gris tertiaire du cadrage #6b6a72 sur surface sombre)', () => {
  const r = ratio(couleur('#6b6a72'), couleur('#1a1a1f'));
  assert.ok(r > 3.2 && r < 3.3, String(r)); // charte: 3,24
});

test('contraste : valeurs de référence de la charte (texte sur surface 14,72 / 17,16, charte §5)', () => {
  assert.ok(Math.abs(ratio(couleur(sombre['texte']!), couleur(sombre['surface']!)) - 14.72) < 0.02);
  assert.ok(Math.abs(ratio(couleur(clair['texte']!), couleur(clair['surface']!)) - 17.16) < 0.02);
});

// ---- kanevas-personnages-allure-jetons: the `--pj-*` family (docs/charte.md « Measured »). Ratios are the charte's, written by hand.
const FAMILLES = ['attr', 'sante', 'comp', 'combat', 'psy', 'objet', 'ident'] as const;
const clairSeul = bloc(':root[data-theme="light"]');
const JETONS_PJ = [
  'papier', 'bloc', 'bloc-2', 'trait', 'ombre', 'encre', 'encre-2', 'encre-3', 'sur-tete', 'nouveau', 'montee', 'montee-texte', 'montee-fond', 'sur-montee',
  ...FAMILLES.flatMap((f) => [f, `${f}-texte`, `${f}-fond`]),
].map((n) => `pj-${n}`);

test('--pj-* : chaque jeton de la charte est défini dans le thème sombre ET dans le thème clair (sans repli sur l’autre)', () => {
  for (const n of JETONS_PJ) {
    assert.ok(n in sombre, `--${n} manque au thème sombre`);
    assert.ok(n in clairSeul, `--${n} manque au thème clair`);
  }
});

// [foreground, background, composited over, ratio dark, ratio light, threshold]
const pairesPj: [string, string, string | null, number, number, number][] = [
  ['pj-encre', 'pj-papier', null, 14.23, 13.57, 4.5],
  ['pj-encre', 'pj-bloc', null, 12.89, 16.92, 4.5],
  ['pj-encre', 'pj-bloc-2', null, 11.63, 15.4, 4.5],
  ['pj-encre-2', 'pj-papier', null, 8.33, 6.95, 4.5],
  ['pj-encre-2', 'pj-bloc', null, 7.54, 8.66, 4.5],
  ['pj-encre-2', 'pj-bloc-2', null, 6.81, 7.88, 4.5],
  ['pj-encre-3', 'pj-papier', null, 5.4, 4.56, 4.5],
  ['pj-encre-3', 'pj-bloc', null, 4.89, 5.69, 4.5],
  ['pj-sur-tete', 'pj-attr', null, 7.47, 8.25, 4.5],
  ['pj-sur-tete', 'pj-sante', null, 6.68, 7.32, 4.5],
  ['pj-sur-tete', 'pj-comp', null, 6.27, 5.92, 4.5],
  ['pj-sur-tete', 'pj-combat', null, 5.74, 5.82, 4.5],
  ['pj-sur-tete', 'pj-psy', null, 8.02, 8.53, 4.5],
  ['pj-sur-tete', 'pj-objet', null, 6.11, 6.18, 4.5],
  ['pj-sur-tete', 'pj-ident', null, 9.09, 9.09, 4.5],
  ['pj-attr-texte', 'pj-bloc', null, 8.72, 8.12, 4.5],
  ['pj-sante-texte', 'pj-bloc', null, 7.83, 7.21, 4.5],
  ['pj-comp-texte', 'pj-bloc', null, 9.37, 7.0, 4.5],
  ['pj-combat-texte', 'pj-bloc', null, 8.27, 6.4, 4.5],
  ['pj-psy-texte', 'pj-bloc', null, 8.31, 8.4, 4.5],
  ['pj-objet-texte', 'pj-bloc', null, 9.63, 7.04, 4.5],
  ['pj-ident-texte', 'pj-bloc', null, 8.94, 8.95, 4.5],
  ['pj-attr-texte', 'pj-attr-fond', 'pj-bloc', 7.05, 7.0, 4.5],
  ['pj-sante-texte', 'pj-sante-fond', 'pj-bloc', 6.48, 6.05, 4.5],
  ['pj-comp-texte', 'pj-comp-fond', 'pj-bloc', 7.26, 6.11, 4.5],
  ['pj-combat-texte', 'pj-combat-fond', 'pj-bloc', 6.52, 5.56, 4.5],
  ['pj-psy-texte', 'pj-psy-fond', 'pj-bloc', 6.58, 6.95, 4.5],
  ['pj-objet-texte', 'pj-objet-fond', 'pj-bloc', 7.27, 6.22, 4.5],
  ['pj-ident-texte', 'pj-ident-fond', 'pj-bloc', 7.08, 7.65, 4.5],
  ['pj-encre', 'pj-nouveau', 'pj-bloc', 8.27, 15.29, 4.5],
  ['pj-montee-texte', 'pj-bloc', null, 10.09, 8.21, 4.5],
  ['pj-montee-texte', 'pj-montee-fond', 'pj-bloc', 8.2, 7.84, 4.5],
  ['pj-sur-montee', 'pj-montee', null, 8.85, 6.42, 4.5],
  ['table', 'pj-bloc', null, 7.45, 6.6, 4.5],
  ['danger', 'pj-bloc', null, 5.77, 5.93, 4.5],
];

for (const [nom, theme, idx] of [['sombre', sombre, 3], ['clair', clair, 4]] as const) {
  for (const p of pairesPj) {
    const [av, ar, dessus, , , seuil] = p;
    test(`contraste ${nom} : --${av} sur --${ar}${dessus ? ` (sur --${dessus})` : ''} ≥ ${seuil} et égal à la charte`, () => {
      let fond = couleur(theme[ar]!);
      if (dessus) fond = sur(fond, couleur(theme[dessus]!));
      const r = ratio(sur(couleur(theme[av]!), fond), fond);
      assert.ok(r >= seuil, `${r.toFixed(2)} < ${seuil}`);
      assert.ok(Math.abs(r - (p[idx] as number)) < 0.02, `${r.toFixed(2)} ≠ ${p[idx]} (charte)`);
    });
  }
}

test('--pj-* : l’encre 3 sur le bloc fermé sombre reste sous le seuil (4,41), la charte l’interdit', () => {
  const r = ratio(couleur(sombre['pj-encre-3']!), couleur(sombre['pj-bloc-2']!));
  assert.ok(Math.abs(r - 4.41) < 0.02 && r < 4.5, String(r));
});

test('--pj-* : le texte du cadre (--texte-3) sur --pj-papier clair est sous le seuil (4,49) : les états vont dans une carte --pj-bloc', () => {
  const r = ratio(couleur(clair['texte-3']!), couleur(clair['pj-papier']!));
  assert.ok(Math.abs(r - 4.49) < 0.02 && r < 4.5, String(r));
});
