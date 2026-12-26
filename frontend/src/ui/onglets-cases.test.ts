// kanevas-personnages-allure-jetons: `Onglets` (variant `chemise`) and `CaseValeur` (`--cv-*`) change nothing for a caller that sets nothing.
// Expected markup and CSS are written by hand from the state before the task (docs/charte.md « Components »).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const React = require('react') as typeof import('react');
const { createElement } = React;
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { Onglets } = (await vite.ssrLoadModule('./onglets.tsx')) as typeof import('./onglets');
const { CaseValeur } = (await vite.ssrLoadModule('./case-valeur.tsx')) as typeof import('./case-valeur');
test.after(() => vite.close());

const LISTE = [{ id: 'a', libelle: 'Alpha' }, { id: 'b', libelle: 'Beta' }, { id: 'c', libelle: 'Gamma' }] as const;
const onglets = (extra: Record<string, unknown> = {}) =>
  renderToStaticMarkup(createElement(Onglets<'a' | 'b' | 'c'>, { etiquette: 'Sections', onglets: LISTE, actif: 'b', onChange: () => {}, prefixe: 'p', ...extra }));

const AVANT =
  '<div class="onglets-liste" role="tablist" aria-label="Sections">' +
  '<button type="button" role="tab" id="p-onglet-a" aria-selected="false" aria-controls="p-panneau-a" tabindex="-1">Alpha</button>' +
  '<button type="button" role="tab" id="p-onglet-b" aria-selected="true" aria-controls="p-panneau-b" tabindex="0">Beta</button>' +
  '<button type="button" role="tab" id="p-onglet-c" aria-selected="false" aria-controls="p-panneau-c" tabindex="-1">Gamma</button></div>';

test('Onglets sans variante : exactement la structure et les classes d’avant', () => {
  assert.equal(onglets(), AVANT);
});

test('Onglets variante « souligne » : identique au défaut', () => {
  assert.equal(onglets({ variante: 'souligne' }), AVANT);
});

test('Onglets variante « chemise » : seule la classe change, le contrat tablist / aria / tabindex tient', () => {
  const h = onglets({ variante: 'chemise' });
  assert.equal(h, AVANT.replace('class="onglets-liste"', 'class="onglets-liste chemise"'));
  assert.equal((h.match(/role="tab"/g) ?? []).length, 3);
});

// The arrows are the handler of the tablist: call it through a minimal hook dispatcher (no DOM in the suite).
function clavier(variante: 'souligne' | 'chemise', actif: string, key: string) {
  const internals = (React as unknown as Record<string, { H: unknown }>)['__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE']!;
  const focus: number[] = [];
  const choisis: string[] = [];
  const boutons = [0, 1, 2].map((i) => ({ focus: () => focus.push(i), scrollIntoView: () => {} }));
  const precedent = internals.H;
  internals.H = { useId: () => 'x', useRef: () => ({ current: { querySelectorAll: () => boutons } }), useEffect: () => {} };
  let arbre: { props: { onKeyDown: (e: unknown) => void; className: string } };
  try {
    arbre = (Onglets as unknown as (p: unknown) => typeof arbre)({ etiquette: 'S', onglets: LISTE, actif, onChange: (id: string) => choisis.push(id), variante });
  } finally {
    internals.H = precedent;
  }
  let evite = false;
  arbre.props.onKeyDown({ key, preventDefault: () => (evite = true) });
  return { choisis, focus, evite, classe: arbre.props.className };
}

for (const variante of ['souligne', 'chemise'] as const) {
  test(`Onglets « ${variante} » : flèches, Home, End, avec bouclage, et focus sur l’onglet choisi`, () => {
    assert.deepEqual(clavier(variante, 'b', 'ArrowRight'), { choisis: ['c'], focus: [2], evite: true, classe: variante === 'chemise' ? 'onglets-liste chemise' : 'onglets-liste' });
    assert.deepEqual(clavier(variante, 'c', 'ArrowRight').choisis, ['a']);
    assert.deepEqual(clavier(variante, 'a', 'ArrowLeft').choisis, ['c']);
    assert.deepEqual(clavier(variante, 'b', 'Home').choisis, ['a']);
    assert.deepEqual(clavier(variante, 'a', 'End').choisis, ['c']);
    const autre = clavier(variante, 'b', 'x');
    assert.deepEqual([autre.choisis, autre.focus, autre.evite], [[], [], false]);
  });
}

// Each sheet is read by its own literal path (AD-sous-systeme-5).
const CSS = {
  './ui.css': () => readFileSync(new URL('./ui.css', import.meta.url), 'utf8'),
  './valeurs.css': () => readFileSync(new URL('./valeurs.css', import.meta.url), 'utf8'),
};
const css = (f: keyof typeof CSS) => CSS[f]();

test('Onglets chemise : les quatre --chemise-* avec leur repli, ui/ ne nomme aucun --pj-', () => {
  const ui = css('./ui.css');
  const regles = ui.split('\n').filter((l) => l.includes('.onglets-liste.chemise')).join('\n') + ui.slice(ui.indexOf('.onglets-liste.chemise [role="tab"] {'), ui.indexOf('/* Curseur'));
  for (const [v, repli] of [['chemise-fond', 'surface-2'], ['chemise-texte', 'texte-2'], ['chemise-actif', 'accent'], ['chemise-sur-actif', 'sur-accent']])
    assert.ok(regles.includes(`var(--${v}, var(--${repli}))`), `--${v} → --${repli}`);
  assert.doesNotMatch(regles, /--pj-/);
  assert.match(regles, /var\(--police-pj-titre\)/);
});

test('Onglets chemise : largeur du libellé dès 640 px (flex: none), parts égales seulement sous 640 px', () => {
  const ui = css('./ui.css');
  const base = ui.match(/^\.onglets-liste\.chemise \[role="tab"\] \{([^}]*)\}/m);
  assert.ok(base, 'règle de base de la chemise');
  assert.match(base[1], /flex:\s*none\b/);
  assert.doesNotMatch(base[1], /flex:\s*1/);
  // the only rule giving the tabs equal parts sits under a max-width: 639px query, nothing at or above 640px
  const parts = ui.split('\n').filter((l) => /\.onglets-liste\.chemise \[role="tab"\][^{]*\{[^}]*flex:\s*1/.test(l));
  assert.equal(parts.length, 1);
  assert.match(parts[0], /^@media \(max-width: 639px\)/);
  for (const l of ui.split('\n').filter((x) => x.startsWith('@media') && x.includes('.onglets-liste.chemise') && /min-width/.test(x)))
    assert.doesNotMatch(l, /flex:\s*1/);
});

test('Onglets sans variante : les règles du défaut ne sont pas touchées par la variante', () => {
  const ui = css('./ui.css');
  for (const r of [
    '.onglets-liste { display: flex; gap: var(--e-1); border-bottom: 1px solid var(--bord); margin: var(--e-4) 0; overflow-x: auto; }',
    '.onglets-liste [role="tab"][aria-selected="true"] { color: var(--texte); border-bottom-color: var(--accent); }',
    '.onglets-liste [role="tab"] { flex: none; white-space: nowrap; }',
  ]) assert.ok(ui.includes(r), r);
  // every new rule is scoped to `.chemise`
  const apres = ui.slice(ui.indexOf('/* Onglets, variant'), ui.indexOf('/* Curseur'));
  for (const l of apres.split('\n').filter((x) => x.startsWith('.') || x.startsWith('@media'))) assert.ok(l.includes('.chemise') || l.startsWith('@media'), l);
});

// ---- CaseValeur
const CV =
  (nom: string, variante: string, valeur: string, sec = '') =>
    `<div class="case-valeur ${variante}" role="group" aria-label="${nom} ${valeur}${sec ? ' ' + sec : ''}">` +
    (variante === 'sante' ? `<span class="case-valeur-nom" aria-hidden="true">${nom}</span>` : '') +
    `<span class="case-valeur-valeur" aria-hidden="true">${valeur}</span>` +
    (variante !== 'sante' ? `<span class="case-valeur-nom" aria-hidden="true">${nom}</span>` : '') +
    (sec ? `<span class="case-valeur-sec" aria-hidden="true">${sec}</span>` : '') +
    '</div>';

test('CaseValeur : la même structure et les mêmes classes qu’avant, pour les trois variantes, sans propriété --cv-* posée', () => {
  assert.equal(renderToStaticMarkup(createElement(CaseValeur, { nom: 'Force', valeur: '14' })), CV('Force', 'simple', '14'));
  assert.equal(renderToStaticMarkup(createElement(CaseValeur, { variante: 'attribut', nom: 'Force', valeur: '+1', secondaire: '14' })), CV('Force', 'attribut', '+1', '14'));
  assert.equal(renderToStaticMarkup(createElement(CaseValeur, { variante: 'sante', nom: 'PV', valeur: '9', secondaire: 'sur 24' })), CV('PV', 'sante', '9', 'sur 24'));
  assert.ok(!renderToStaticMarkup(createElement(CaseValeur, { nom: 'F', valeur: '1' })).includes('style='));
});

test('CaseValeur : l’indice reste le nom accessible décrit par aria-describedby', () => {
  const h = renderToStaticMarkup(createElement(CaseValeur, { nom: 'Force', valeur: '14', indice: 'Aide' }));
  assert.match(h, /title="Aide" aria-describedby="cv-Force-indice"/);
  assert.match(h, /<span id="cv-Force-indice" class="visuellement-cache">Aide<\/span>/);
});

test('CaseValeur : chaque --cv-* se replie sur le jeton que le composant lisait avant', () => {
  const v = css('./valeurs.css');
  const regle = (sel: string) => v.split('\n').join(' ').match(new RegExp(sel.replace(/[.[\]]/g, '\\$&') + ' \\{([^}]*)\\}'))![1]!;
  assert.match(regle('.case-valeur'), /background: var\(--cv-fond, var\(--surface\)\)/);
  assert.match(regle('.case-valeur-valeur'), /color: var\(--cv-texte, var\(--texte\)\)/);
  assert.match(regle('.case-valeur.attribut .case-valeur-sec'), /background: var\(--cv-rond, var\(--surface\)\)/);
  assert.match(regle('.case-valeur.attribut .case-valeur-sec'), /color: var\(--cv-sur-rond, var\(--texte\)\)/);
  assert.match(regle('.case-valeur.attribut'), /background: var\(--cv-fond, var\(--surface-2\)\)/);
  assert.doesNotMatch(v, /--pj-/);
});
