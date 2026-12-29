import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

// Task kanevas-rv-fondations: tokens of docs/charte.md, self-hosted fonts, lucide icons.
const racine = new URL('../../../', import.meta.url).pathname;
const lire = (p: string) => readFileSync(join(racine, p), 'utf8');
const tokens = lire('frontend/src/ui/tokens.css');

function bloc(selecteur: string): Record<string, string> {
  const debut = tokens.indexOf(selecteur + ' {');
  assert.ok(debut >= 0, `bloc ${selecteur} absent`);
  const corps = tokens.slice(tokens.indexOf('{', debut) + 1, tokens.indexOf('\n}', debut));
  const out: Record<string, string> = {};
  for (const m of corps.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}
const sombre = bloc(':root');
const clair = bloc(':root[data-theme="light"]');
const norm = (v: string) => v.replace(/\s+/g, '').toLowerCase();

// Hand-written from the table of docs/charte.md §2 (dark, light).
const attendu: Record<string, [string, string]> = {
  fond: ['#121317', '#fcfcfd'],
  'fond-lateral': ['#0e0f12', '#f4f5f7'],
  surface: ['#191a1f', '#ffffff'],
  'surface-2': ['#202128', '#f1f2f5'],
  'surface-3': ['#2a2b33', '#e8e9ee'],
  bord: ['rgba(255,255,255,.08)', 'rgba(22,26,44,.09)'],
  'bord-fort': ['rgba(255,255,255,.14)', 'rgba(22,26,44,.16)'],
  'bord-champ': ['#74757f', '#808290'],
  texte: ['#ebecf0', '#1a1b22'],
  'texte-2': ['#a6a7b0', '#4a4c58'],
  'texte-3': ['#8b8c97', '#646674'],
  accent: ['#8b9bf0', '#3a4cc0'],
  'sur-accent': ['#11142b', '#ffffff'],
  'accent-texte': ['#9aa6f5', '#3a4cc0'],
  'accent-fond': ['rgba(154,166,245,.16)', 'rgba(58,76,192,.10)'],
  mj: ['#f2a33c', '#8a5300'],
  'mj-fond': ['rgba(242,163,60,.14)', 'rgba(214,140,30,.14)'],
  'mj-bord': ['rgba(242,163,60,.42)', 'rgba(176,108,10,.45)'],
  'mj-trame': ['rgba(242,163,60,.075)', 'rgba(176,108,10,.09)'],
  table: ['#3fc79a', '#08694a'],
  'table-fond': ['rgba(63,199,154,.14)', 'rgba(8,105,74,.12)'],
  'table-bord': ['rgba(63,199,154,.55)', 'rgba(8,105,74,.70)'],
  danger: ['#ec7b6f', '#b4352b'],
  'sur-danger': ['#1a0c0a', '#ffffff'],
  'danger-fond': ['rgba(236,123,111,.14)', 'rgba(180,53,43,.10)'],
  focus: ['#9aa6f5', '#3a4cc0'],
  voile: ['rgba(5,6,9,.62)', 'rgba(20,22,34,.38)'],
  squelette: ['rgba(255,255,255,.06)', 'rgba(22,26,44,.07)'],
};

for (const [nom, [s, c]] of Object.entries(attendu)) {
  test(`tokens : --${nom} porte la valeur de la charte, sombre et clair`, () => {
    assert.equal(norm(sombre[nom] ?? ''), norm(s));
    assert.equal(norm(clair[nom] ?? ''), norm(c));
  });
}

test('tokens : les noms que le code lisait déjà sont tous encore définis', () => {
  for (const n of ['fond', 'surface', 'bord', 'bord-champ', 'texte', 'accent', 'mj', 'table', 'danger', 'focus', 'police-titre', 'police-texte', 'duree', 'rayon-champ', 'rayon-panneau', 'e-1', 'e-5', 't-13', 't-22'])
    assert.ok(n in sombre, `--${n} manquant`);
});

test('tokens : espace, rayons, mouvement et échelle de la charte', () => {
  assert.equal(sombre['duree'], '160ms');
  assert.equal(norm(sombre['courbe']!), 'cubic-bezier(.2,.7,.2,1)');
  assert.deepEqual([sombre['e-6'], sombre['e-7'], sombre['e-8']], ['32px', '48px', '64px']);
  assert.deepEqual([sombre['rayon-item'], sombre['rayon-champ'], sombre['rayon-panneau']], ['6px', '8px', '12px']);
  assert.deepEqual([sombre['t-18'], sombre['t-32'], sombre['t-40']], ['18px', '32px', '40px']);
  assert.ok(sombre['ombre-flottant'] && clair['ombre-flottant']);
  assert.match(tokens, /prefers-reduced-motion: reduce\) \{ :root \{ --duree: 0ms/);
});

function fichiers(dir: string, ext: RegExp, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) fichiers(p, ext, out);
    else if (ext.test(f)) out.push(p);
  }
  return out;
}

// The night map's palette lives with the map (carte-allure, Monsieur 2026-12-16), the session table's with its components (dark
// only, validated on its mockup, 2026-12-27): the two other files allowed to write a colour.
const PALETTE_CARTE = 'outils/swn/galaxie/carte-palette.css';
const PALETTE_TABLE = 'outils/table/seance/ui/palette.css';

test('aucun fichier CSS hors tokens.css, la palette de la carte et celle de la table n’écrit une couleur en dur', () => {
  const css = fichiers(join(racine, 'frontend'), /\.css$/).filter((p) => !p.includes('node_modules') && ![join('ui', 'tokens.css'), PALETTE_CARTE, PALETTE_TABLE].some((f) => p === join(racine, 'frontend/src', f)));
  assert.ok(css.length >= 1);
  for (const p of css) {
    const txt = readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(txt, /#[0-9a-fA-F]{3,8}\b/, p);
    assert.doesNotMatch(txt, /\b(rgba?|hsla?|oklch|oklab|lab|lch|hwb|color-mix)\(/, p);
    assert.doesNotMatch(txt, /:\s*(white|black|red|blue|green|gray|grey|orange|yellow|purple)\b/i, p);
  }
});

test('la palette de la carte ne déclare que des propriétés personnalisées, et galaxie.css l’importe', () => {
  const txt = lire('frontend/src/' + PALETTE_CARTE).replace(/\/\*[\s\S]*?\*\//g, '');
  const declarations = [...txt.matchAll(/\{([^}]*)\}/g)].flatMap((m) => m[1]!.split(';').map((d) => d.trim()).filter(Boolean));
  assert.ok(declarations.length >= 20);
  for (const d of declarations) assert.match(d, /^--[a-z0-9-]+\s*:/, d);
  assert.match(lire('frontend/src/outils/swn/galaxie/galaxie.css'), /^@import '\.\/carte-palette\.css';/);
  assert.doesNotMatch(tokens, /--nuit-/, 'la palette de nuit a quitté tokens.css');
});

test('la palette de la table ne déclare que des propriétés personnalisées, sous ses classes seulement, et ui.css l’importe', () => {
  const txt = lire('frontend/src/' + PALETTE_TABLE).replace(/\/\*[\s\S]*?\*\//g, '');
  const regles = [...txt.matchAll(/([^{}]+)\{([^}]*)\}/g)];
  assert.ok(regles.length >= 9);
  for (const [, selecteur, corps] of regles) {
    // Never `:root`: the names of tokens.css are redeclared here, they would repaint the whole application.
    assert.match(selecteur!.trim(), /^(:is\()?\.ts-[a-z-]+(, \.ts-[a-z-]+)*\)?$/, selecteur!.trim());
    for (const d of corps!.split(';').map((x) => x.trim()).filter(Boolean)) assert.match(d, /^--[a-z0-9-]+\s*:/, d);
  }
  assert.match(lire('frontend/src/outils/table/seance/ui/ui.css'), /^@import '\.\/palette\.css';/);
});

test('polices : les trois familles et lucide-react sont des dépendances aux versions épinglées', () => {
  const dep = JSON.parse(lire('package.json')).dependencies as Record<string, string>;
  for (const n of ['@fontsource-variable/fraunces', '@fontsource-variable/newsreader', '@fontsource/inter', 'lucide-react'])
    assert.match(dep[n] ?? '', /^\d+\.\d+\.\d+$/, n);
});

test('polices : main.tsx importe Fraunces, Newsreader (avec italique) et Inter 400/500/600', () => {
  const main = lire('frontend/src/main.tsx');
  for (const m of ['@fontsource-variable/fraunces', '@fontsource-variable/newsreader/opsz-italic', '@fontsource/inter/400', '@fontsource/inter/500', '@fontsource/inter/600'])
    assert.ok(main.includes(m), m);
});

test('polices : les piles de tokens nomment les familles servies par @fontsource', () => {
  assert.match(sombre['police-titre']!, /"Fraunces Variable"/);
  assert.match(sombre['police-lecture']!, /"Newsreader Variable"/);
  assert.match(sombre['police-texte']!, /^"Inter"/);
  // the family names must be the ones the packages actually declare
  const fr = readFileSync(join(racine, 'node_modules/@fontsource-variable/fraunces/opsz.css'), 'utf8');
  const ne = readFileSync(join(racine, 'node_modules/@fontsource-variable/newsreader/opsz.css'), 'utf8');
  const it = readFileSync(join(racine, 'node_modules/@fontsource/inter/400.css'), 'utf8');
  assert.match(fr, /font-family:\s*'Fraunces Variable'/);
  assert.match(ne, /font-family:\s*'Newsreader Variable'/);
  assert.match(it, /font-family:\s*'Inter'/);
});

test('build : le navigateur n’a aucune requête vers un autre hôte (CSS, HTML) et les woff2 sont servis', (t) => {
  const pub = join(racine, 'dist/public');
  if (!existsSync(join(pub, 'index.html'))) return t.skip('npm run build non lancé');
  const css = fichiers(pub, /\.css$/);
  assert.ok(css.length >= 1);
  for (const p of [...css, join(pub, 'index.html')])
    assert.doesNotMatch(readFileSync(p, 'utf8'), /(https?:)?\/\/(fonts\.(googleapis|gstatic)|cdn|unpkg|[a-z0-9.-]+\.[a-z]{2,})\//i, p);
  const all = css.map((p) => readFileSync(p, 'utf8')).join('\n');
  for (const f of ['Fraunces Variable', 'Newsreader Variable', 'Inter']) assert.ok(all.includes(f), f);
  assert.match(all, /font-style:\s*italic/);
  assert.ok(fichiers(pub, /\.woff2$/).length >= 3);
});

test('icônes : lucide-react est installé et exporte ses icônes', async () => {
  const m = (await import('lucide-react')) as Record<string, unknown>;
  for (const n of ['LayoutGrid', 'Flag', 'NotebookPen', 'UsersRound', 'Lock', 'Eye', 'PenLine', 'Sparkles', 'LogOut', 'PanelLeft'])
    assert.ok(n in m, n);
});

test('polices : @fontsource/orbitron est une dépendance épinglée, importée par l’entrée de l’outil, et la pile --police-pj-titre nomme la famille servie', () => {
  const dep = JSON.parse(lire('package.json')).dependencies as Record<string, string>;
  assert.match(dep['@fontsource/orbitron'] ?? '', /^\d+\.\d+\.\d+$/);
  const entree = lire('frontend/src/outils/swn/personnages/index.tsx');
  assert.match(entree, /import\s+'@fontsource\/orbitron\/700\.css'/);
  assert.doesNotMatch(lire('frontend/src/main.tsx'), /orbitron/);
  const pile = sombre['police-pj-titre'] ?? '';
  assert.match(pile, /^"Orbitron",\s*"Inter",\s*system-ui,\s*sans-serif$/);
  assert.equal(norm(clair['police-pj-titre'] ?? pile), norm(pile));
  const css = lire('node_modules/@fontsource/orbitron/700.css');
  assert.match(css, /font-family:\s*'Orbitron'/);
  assert.match(css, /font-weight:\s*700/);
  assert.doesNotMatch(css, /fonts\.(googleapis|gstatic)/);
});

test('tokens : les valeurs des jetons --pj-* sont celles de la charte, sombre et clair', () => {
  const attenduPj: Record<string, [string, string]> = {
    'pj-papier': ['#1b1915', '#e9e4da'], 'pj-bloc': ['#24221d', '#fffdf9'], 'pj-bloc-2': ['#2c2a24', '#f6f2ea'],
    'pj-trait': ['rgba(255,240,210,.09)', 'rgba(60,45,20,.10)'], 'pj-ombre': ['0 1px 2px rgba(0,0,0,.18)', '0 1px 2px rgba(0,0,0,.18)'],
    'pj-encre': ['#ece7dc', '#1d1b17'], 'pj-encre-2': ['#b9b2a4', '#4f4a40'], 'pj-encre-3': ['#958e80', '#6b6559'], 'pj-sur-tete': ['#ffffff', '#ffffff'],
    'pj-attr': ['#34558a', '#2f4f7f'], 'pj-sante': ['#a8312f', '#a3262a'], 'pj-comp': ['#1c6b67', '#1f6f6b'], 'pj-combat': ['#a84a19', '#a8481a'],
    'pj-psy': ['#5f3f93', '#5d3a8e'], 'pj-objet': ['#7a5e10', '#7a5d0f'], 'pj-ident': ['#3d4a55', '#3d4a55'],
    'pj-attr-texte': ['#a9c1ec', '#2f4f7f'], 'pj-sante-texte': ['#f4a09a', '#a3262a'], 'pj-comp-texte': ['#7fd6cb', '#1a625e'], 'pj-combat-texte': ['#f3ab7c', '#9c4317'],
    'pj-psy-texte': ['#c9b0f2', '#5d3a8e'], 'pj-objet-texte': ['#e6c766', '#6e540d'], 'pj-ident-texte': ['#b7c4cf', '#3d4a55'],
    'pj-attr-fond': ['rgba(110,150,220,.14)', '#e6edf7'], 'pj-sante-fond': ['rgba(240,110,100,.13)', '#f9e5e4'], 'pj-comp-fond': ['rgba(90,200,185,.13)', '#e1f1ef'],
    'pj-combat-fond': ['rgba(240,150,90,.13)', '#fbeadf'], 'pj-psy-fond': ['rgba(180,140,240,.14)', '#ece5f6'], 'pj-objet-fond': ['rgba(220,190,90,.13)', '#f6efd9'],
    'pj-ident-fond': ['rgba(160,180,200,.12)', '#e8ecef'],
    'pj-nouveau': ['rgba(226,184,102,.20)', '#fff1c9'], 'pj-montee': ['#e2b866', '#c99a3e'], 'pj-montee-texte': ['#f0c97a', '#7a3e00'],
    'pj-montee-fond': ['rgba(226,184,102,.10)', '#fff7e8'], 'pj-sur-montee': ['#2a1d00', '#2a1d00'],
  };
  assert.equal(Object.keys(attenduPj).length, 35);
  for (const [n, [s, c]] of Object.entries(attenduPj)) {
    assert.equal(norm(sombre[n] ?? ''), norm(s), `--${n} sombre`);
    assert.equal(norm(clair[n] ?? ''), norm(c), `--${n} clair`);
  }
});

test('source : aucun fichier de frontend/src hors outils/swn/personnages/ et tokens.css ne lit --pj- (commentaires exceptés, tests exceptés)', () => {
  const src = join(racine, 'frontend/src');
  const hors = fichiers(src, /\.(tsx?|css)$/).filter((p) => {
    const rel = p.slice(src.length + 1);
    return !rel.startsWith('outils/swn/personnages/') && rel !== 'ui/tokens.css' && !/\.test\.tsx?$/.test(rel);
  });
  assert.ok(hors.length > 50);
  const fautifs = hors.filter((p) => /--pj-/.test(readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')));
  assert.deepEqual(fautifs.map((p) => p.slice(src.length + 1)), []);
});
