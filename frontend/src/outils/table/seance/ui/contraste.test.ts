// The palette of the session table (D1): every text on every ground it may be written on reaches 4.5:1 (docs/charte.md, WCAG AA).
// Colours are read from palette.css and computed here: `var()`, `color-mix()`, stacked gradients. A gradient counts at each of
// its stops, the worst one decides.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const sansCommentaires = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const palette = sansCommentaires(readFileSync(new URL('./palette.css', import.meta.url), 'utf8'));
const tokens = sansCommentaires(readFileSync(new URL('../../../../ui/tokens.css', import.meta.url), 'utf8'));

type Jetons = Record<string, string>;
/** The custom properties of the rules whose selector is exactly `selecteur`. */
function bloc(css: string, selecteur: string): Jetons {
  const out: Jetons = {};
  for (const [, s, corps] of css.matchAll(/([^{}]+)\{([^}]*)\}/g))
    if (s!.trim() === selecteur) for (const m of corps!.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+)/g)) out[m[1]!] = m[2]!.trim();
  assert.ok(Object.keys(out).length, `bloc ${selecteur} absent`);
  return out;
}
const FAMILLES = ['attr', 'sante', 'comp', 'combat', 'psy', 'objet', 'ident'];
const racine = bloc(palette, '.ts-racine');
const derives = bloc(palette, `:is(${FAMILLES.map((f) => `.ts-fam-${f}`).join(', ')})`);
const famille = (f: string): Jetons => ({ ...racine, ...derives, ...bloc(palette, `.ts-fam-${f}`) });

type Rgba = [number, number, number, number];
/** Splits on the commas outside of parentheses. */
function morceaux(v: string): string[] {
  const out = [''];
  let p = 0;
  for (const c of v) {
    if (c === '(') p++;
    if (c === ')') p--;
    if (c === ',' && p === 0) out.push('');
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim());
}
function deplier(v: string, j: Jetons): string {
  for (let i = 0; /var\(/.test(v); i++) {
    assert.ok(i < 20, `var() sans fin : ${v}`);
    v = v.replace(/var\(--([a-z0-9-]+)\)/g, (_, n: string) => {
      assert.ok(n in j, `--${n} inconnu de la palette`);
      return j[n]!;
    });
  }
  return v;
}
function couleur(v: string): Rgba {
  if (v === 'transparent') return [0, 0, 0, 0];
  let m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join('') : m[1]!;
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1) as Rgba;
  }
  m = v.match(/^rgba\((.+)\)$/);
  if (m) return m[1]!.split(',').map(Number) as Rgba;
  m = v.match(/^color-mix\((.+)\)$/);
  assert.ok(m, `couleur illisible : ${v}`);
  const [espace, a, b] = morceaux(m[1]!);
  assert.equal(espace, 'in srgb');
  const [, ca, p] = a!.match(/^(.+)\s([\d.]+)%$/)!;
  const [x, y, t] = [couleur(ca!), couleur(b!), Number(p) / 100];
  const alpha = x[3] * t + y[3] * (1 - t);
  return [0, 1, 2].map((i) => (x[i]! * x[3] * t + y[i]! * y[3] * (1 - t)) / alpha).concat(alpha) as Rgba;
}
/** The colours a layer takes: the stops of a gradient, or the colour itself. */
function arrets(couche: string): Rgba[] {
  const m = couche.match(/^(?:repeating-)?(?:linear|radial)-gradient\((.+)\)$/);
  if (!m) return [couleur(couche)];
  return morceaux(m[1]!).filter((a) => /^(#|rgba|color-mix|transparent)/.test(a)).map((a) => couleur(a.match(/^(#\w+|transparent|(?:rgba|color-mix)\(.*\))/)![1]!));
}
const sur = (a: Rgba, b: Rgba): Rgba => [0, 1, 2].map((i) => a[i]! * a[3] + b[i]! * (1 - a[3])).concat(1) as Rgba;
/** Every colour a ground may show, over `dessous` when it is see-through. */
function fonds(v: string, j: Jetons, dessous: Rgba[] = []): Rgba[] {
  return morceaux(deplier(v, j)).reverse().reduce<Rgba[]>((bas, couche) => arrets(couche).flatMap((c) => {
    assert.ok(c[3] === 1 || bas.length, `fond transparent sans dessous : ${v}`);
    return c[3] === 1 ? [c] : bas.map((b) => sur(c, b));
  }), dessous);
}
function lum(c: Rgba): number {
  const [r, g, b] = c.slice(0, 3).map((x) => ((x / 255) <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function rapport(a: Rgba, b: Rgba): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}
/** The worst contrast of an ink on a ground, itself laid on another. */
function pire(encre: string, fond: string, j: Jetons, dessous?: string): number {
  const f = fonds(`var(--${fond})`, j, dessous ? fonds(`var(--${dessous})`, j) : []);
  return Math.min(...f.map((b) => rapport(sur(couleur(deplier(`var(--${encre})`, j)), b), b)));
}

// [ground, what lies under a see-through one, inks]
const POSES: [string, string | null, string[]][] = [
  ['fond', null, ['texte', 'texte-2', 'texte-3', 'encre', 'encre-2', 'encre-3', 'accent-texte', 'table', 'mj', 'danger']],
  ['fond-lateral', null, ['texte', 'texte-2', 'texte-3', 'accent-texte', 'fam-ident-texte']],
  ['s-ciel', null, ['texte', 'texte-2', 'blanc', 'encre-2', 'accent-texte', 'danger-texte', 'encre-eteinte']],
  ['s-colonne', 's-ciel', ['texte', 'texte-2']],
  ['s-papier', null, ['encre', 'encre-2', 'encre-3']],
  ['s-bac', null, ['texte', 'texte-2', 'encre-2', 'encre-3', 'encre-eteinte']],
  ['s-puits', null, ['encre', 'encre-2', 'encre-3']],
  ['surface', null, ['texte', 'texte-2', 'texte-3', 'accent-texte', 'table', 'mj', 'danger']],
  ['surface-2', null, ['texte', 'texte-2', 'texte-3', 'accent-texte', 'table', 'mj', 'danger', 'encre-eteinte']],
  ['surface-3', null, ['texte', 'texte-2']],
  ['s-plein', null, ['encre', 'encre-2', 'encre-3']],
  ['s-plein-2', null, ['encre', 'encre-2']],
  ['s-bloc', null, ['encre', 'encre-2', 'texte-2', 'texte-3', 'accent-texte', 'table', 'mj', 'danger-texte', 'camp-ennemi-texte', 'camp-allie', 'fam-ident-texte']],
  ['s-carte', null, ['encre', 'encre-2', 'texte-2']],
  ['s-panneau', null, ['texte', 'texte-2', 'texte-3', 'encre-2', 'accent-texte', 'danger-texte', 'encre-eteinte']],
  ['s-tete', null, ['encre', 'encre-2', 'texte-2']],
  ['s-lecture', null, ['texte', 'texte-2', 'table']],
  ['s-bulle', null, ['texte', 'texte-2', 'accent-texte']],
  ['s-pastille', null, ['texte', 'texte-2', 'accent-texte', 'table', 'mj']],
  ['s-ecran', null, ['texte', 'texte-2']],
  ['s-carte-fermee', 's-bloc', ['encre', 'encre-2']],
  ['s-carte-ouverte', null, ['encre', 'encre-2', 'fam-comp-texte']],
  ['s-voilee', 's-bloc', ['encre', 'encre-2']],
  ['s-nav', null, ['encre', 'encre-2']],
  ['s-nav-joint', 's-bloc', ['encre']],
  ['s-fumee', null, ['encre', 'encre-2']],
  ['accent', null, ['sur-accent']],
  ['camp-allie', null, ['sur-accent']],
  ['camp-neutre', null, ['sur-accent']],
  ['danger', null, ['sur-danger']],
  ['accent-fond', 'surface', ['texte', 'accent-texte']],
  ['table-fond', 'surface', ['texte', 'table']],
  ['danger-fond', 'surface', ['texte', 'danger']],
  ['neutre-fond', 'surface', ['texte', 'texte-2']],
  ['clair-fond', 'surface', ['texte']],
  ['mj-fond', null, ['texte', 'encre-2', 'mj']],
  ['mj-section-fond', null, ['texte', 'mj']],
  ['trame-mj', 'mj-fond', ['texte', 'mj']],
  ['trame-mj', 's-bloc', ['mj']],
  ['mj', null, ['s-pastille']],
  ['k-fond-repos', null, ['texte', 'k-encre-2-repos', 'fam-sante-texte']],
  ['k-fond-appui', null, ['texte', 'k-encre-2-repos', 'encre-2', 'blanc', 'k-encre-2-choisi', 'k-encre-choisi-table', 'texte-2', 'k-encre-2-jet']],
  ['k-fond-eteint', null, ['encre-eteinte']],
  ['k-fond-choisi', null, ['blanc', 'k-encre-2-choisi']],
  ['k-fond-choisi-table', null, ['k-encre-choisi-table']],
  ['k-fond-principal', null, ['sur-accent', 'k-encre-2-principal']],
  ['k-fond-principal-appui', null, ['sur-accent', 'k-encre-2-principal']],
  ['k-fond-danger', null, ['danger-texte']],
  ['k-fond-danger-appui', null, ['danger-texte']],
  ['k-fond-danger-choisi', null, ['sur-danger']],
  ['k-fond-abime', null, ['blanc']],
  ['k-fond-repere', null, ['blanc']],
  ['case-zero', null, ['s-bac']],
  ['coche-fond', null, ['sur-accent']],
  ['moitie-joueurs', null, ['texte', 'encre-2']],
  ['moitie-joueurs-titre', 'moitie-joueurs', ['table-encre']],
  ['menace-forte', null, ['texte', 'danger']],
  ['sceau-courant', null, ['sur-accent']],
  ['tour-fond', null, ['encre', 'tour-encre-2']],
  ['tour-tete', 'tour-fond', ['encre', 'tour-encre-2']],
  ['ligne-nous', 's-bloc', ['encre', 'encre-2']],
  ['ligne-attendue', null, ['encre', 'tour-encre-2']],
  ['etape-fond', null, ['blanc']],
  ['etape-numero', null, ['etape-numero-encre']],
  ['etape-rond', null, ['encre']],
  ['etape-rond-libre', null, ['blanc']],
  ['courant-fond', 's-panneau', ['texte', 'courant-encre-2', 'courant-ici']],
  ['courant-fond-couche', 's-panneau', ['texte', 'courant-encre-2']],
];
// The same, once per family. `combat` writes its figures in white, its red never carries a text.
const POSES_FAMILLE: [string, string | null, string[]][] = [
  ['s-bulle', null, ['ct']],
  ['s-ciel', null, ['ct']],
  ['s-puits', null, ['ct']],
  ['s-bloc', null, ['ct']],
  ['s-carte', null, ['ct']],
  ['s-panneau', null, ['ct']],
  ['cf', 's-bloc', ['ct', 'encre']],
  ['ct-appui', null, ['ct']],
  ['etiquette-fond', null, ['texte', 'ct']],
  ['c', null, ['blanc']],
  ['k-fond-jet', null, ['blanc', 'k-encre-2-jet']],
  ['k-fond-jet-appui', null, ['blanc', 'k-encre-2-jet']],
  ['de-corps', null, ['blanc']],
];

const SEUIL = 4.5;
for (const [fond, dessous, encres] of POSES)
  test(`contraste ≥ ${SEUIL} sur --${fond}${dessous ? ` (posé sur --${dessous})` : ''}`, () => {
    for (const e of encres) {
      const r = pire(e, fond, racine, dessous ?? undefined);
      assert.ok(r >= SEUIL, `--${e} : ${r.toFixed(2)}`);
    }
  });
for (const f of FAMILLES)
  test(`contraste ≥ ${SEUIL} : la famille ${f}, chiffre, plaque, touche de jet, étiquette, dé`, () => {
    for (const [fond, dessous, encres] of POSES_FAMILLE)
      for (const e of encres) {
        const r = pire(e, fond, famille(f), dessous ?? undefined);
        assert.ok(r >= SEUIL, `--${e} sur --${fond} : ${r.toFixed(2)}`);
      }
  });

test('contraste : chaque fond de la palette est dans la liste (un fond ajouté y prend sa ligne)', () => {
  const vus = new Set([...POSES, ...POSES_FAMILLE].map(([f]) => f));
  const deFond = [...Object.keys(racine), ...Object.keys(derives)].filter((n) => /^(s-|surface|k-fond-|fond)|-fond$/.test(n) && !/^fam-/.test(n));
  assert.ok(deFond.length > 35);
  // Two grounds lighten the family's plate at their very top, above the text: --c itself is judged with white, the lightened top below.
  assert.deepEqual(deFond.filter((n) => !vus.has(n)), ['plaque-fond', 'rond-fond']);
});

test('contraste : le haut éclairci d’une plaque et d’un rond, au-dessus du texte, reste à 3:1 du blanc au moins', () => {
  for (const f of FAMILLES) for (const n of ['plaque-fond', 'rond-fond']) {
    const r = pire('blanc', n, famille(f));
    assert.ok(r >= 3, `${f}, --${n} : ${r.toFixed(2)}`);
  }
});

test('contraste : le bord d’un champ et l’anneau du focus se voient (3:1)', () => {
  for (const f of ['s-bac', 'surface', 'surface-2', 'surface-3']) assert.ok(pire('bord-champ', f, racine) >= 3, f);
  for (const f of ['s-ciel', 's-bloc', 's-panneau', 's-carte']) assert.ok(pire('focus', f, racine) >= 3, f);
});

test('contraste : les valeurs de référence du design (texte sur surface 15,1 ; deuxième encre sur la touche 4,67 ; éteinte 4,74)', () => {
  const proche = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.06, `${a.toFixed(2)} ≠ ${b}`);
  proche(pire('texte', 'surface', racine), 15.1);
  proche(pire('k-encre-2-repos', 'k-fond-repos', racine), 4.67);
  proche(pire('encre-eteinte', 'k-fond-eteint', racine), 4.74);
  proche(pire('blanc', 'k-fond-repere', racine), 4.66);
});

test('contraste : le calcul sait échouer (la troisième encre sur une touche)', () => assert.ok(pire('texte-3', 'k-fond-repos', racine) < SEUIL));

test('sombre seul : tout ce que le thème clair change dans tokens.css est redéclaré sous la racine de la table', () => {
  const sombre = bloc(tokens, ':root');
  const clair = bloc(tokens, ':root[data-theme="light"]');
  const change = Object.keys(clair).filter((n) => clair[n] !== sombre[n]);
  assert.ok(change.length > 30);
  // --pj-*: read by the character sheet only (ui/fondations.test.ts); its place at the table is settled with its screen.
  assert.deepEqual(change.filter((n) => !n.startsWith('pj-') && !(n in racine)), []);
});

test('l’écran des joueurs garde les jetons sombres de Kanevas, un pour un, sous la racine aussi', () => {
  const sombre = bloc(tokens, ':root');
  const joueurs = bloc(palette, '.ts-joueurs');
  const norme = (v: string | undefined) => v?.replace(/\s+/g, '');
  for (const [n, v] of Object.entries(joueurs)) assert.equal(norme(v), norme(sombre[n]), `--${n}`);
  // Nothing of the night blue goes down to it: each name of tokens.css the root redeclares comes back.
  assert.deepEqual(Object.keys(racine).filter((n) => n in sombre && !(n in joueurs)), []);
});
