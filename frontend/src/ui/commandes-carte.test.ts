// Floating map controls (AD-pleinecran-2, B-120), reviewer's tests: markup only (no DOM, no click), the stylesheet read as a file.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { createElement } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { CommandesCarte, ColonneZoom } = (await vite.ssrLoadModule('./commandes-carte.tsx')) as typeof import('./commandes-carte');
const { PanneauLateral } = (await vite.ssrLoadModule('./panneau-lateral.tsx')) as typeof import('./panneau-lateral');
test.after(() => vite.close());

const css = readFileSync(new URL('./ui.css', import.meta.url), 'utf8');
const noop = () => {};
const colonne = (o: { zoom?: number; pleinEcran?: boolean }) => renderToStaticMarkup(createElement(ColonneZoom, {
  zoom: o.zoom ?? 2, zoomMin: 1, zoomMax: 4, pleinEcran: o.pleinEcran ?? false,
  onZoomAvant: noop, onZoomArriere: noop, onRecentrer: noop, onPleinEcran: noop,
}));
const bouton = (html: string, nom: string) => html.match(new RegExp(`<button[^>]*aria-label="${nom}"[^>]*>`))?.[0];

test('une place vide ne dessine rien ; chaque place pose son contenu', () => {
  assert.equal(renderToStaticMarkup(createElement(CommandesCarte, {})).includes('cc-place'), false);
  assert.equal(renderToStaticMarkup(createElement(CommandesCarte, { hautGauche: null, bas: false })).includes('cc-place'), false);
  const h = renderToStaticMarkup(createElement(CommandesCarte, { hautGauche: 'AA', hautDroite: 'BB', basGauche: 'CC', bas: 'DD' }));
  for (const [classe, texte] of [['cc-haut-gauche', 'AA'], ['cc-haut-droite', 'BB'], ['cc-bas-gauche', 'CC'], ['cc-bas', 'DD']]) {
    assert.match(h, new RegExp(`class="cc-place ${classe}">${texte}</div>`));
  }
  const un = renderToStaticMarkup(createElement(CommandesCarte, { basGauche: 'Légende' }));
  assert.equal((un.match(/cc-place/g) ?? []).length, 1);
});

test('Plein écran : aria-pressed et nom qui bascule', () => {
  const hors = colonne({ pleinEcran: false });
  assert.match(bouton(hors, 'Plein écran')!, /aria-pressed="false"/);
  assert.equal(bouton(hors, 'Quitter le plein écran'), undefined);
  const dans = colonne({ pleinEcran: true });
  assert.match(bouton(dans, 'Quitter le plein écran')!, /aria-pressed="true"/);
  assert.equal(bouton(dans, 'Plein écran'), undefined);
});

test('« + » inactif à la borne haute, « − » à la basse, les deux actifs entre les deux', () => {
  const actif = (h: string, n: string) => !/aria-disabled/.test(bouton(h, n)!);
  const haut = colonne({ zoom: 4 });
  assert.equal(actif(haut, 'Zoom avant'), false);
  assert.equal(actif(haut, 'Zoom arrière'), true);
  const bas = colonne({ zoom: 1 });
  assert.equal(actif(bas, 'Zoom avant'), true);
  assert.equal(actif(bas, 'Zoom arrière'), false);
  const milieu = colonne({ zoom: 2 });
  assert.equal(actif(milieu, 'Zoom avant') && actif(milieu, 'Zoom arrière'), true);
  assert.equal(actif(colonne({ zoom: 5 }), 'Zoom avant'), false);
  assert.equal(actif(colonne({ zoom: 0 }), 'Zoom arrière'), false);
  for (const n of ['Zoom avant', 'Zoom arrière', 'Recentrer']) assert.doesNotMatch(bouton(milieu, n)!, /aria-pressed/);
});

test('la feuille de style : couche 45 de plein-fenetre, zone sûre, cadre inerte, cibles 44 px', () => {
  const z = (sel: string) => Number(css.match(new RegExp(`${sel.replace(/[.]/g, '\\.')}\\s*\\{[^}]*z-index:\\s*(\\d+)`))?.[1]);
  const couche = Number(css.match(/body\.plein-fenetre[^{]*\{[^}]*z-index:\s*(\d+)/)?.[1]);
  assert.ok(couche > z('.med-depot') && couche < z('.voile'), `couche ${couche}`);
  assert.equal(z('.med-depot'), 40);
  assert.equal(z('.voile'), 50);
  assert.ok(couche > z('.panneau-lateral'));
  for (const c of ['top', 'right', 'bottom', 'left']) assert.match(css, new RegExp(`env\\(safe-area-inset-${c}\\)`));
  assert.match(css, /\.commandes-carte\s*\{[^}]*pointer-events:\s*none/);
  assert.match(css, /\.cc-place > \*[^{]*\{\s*pointer-events:\s*auto/);
  assert.match(css, /\.commandes-carte \.bouton-icone[^{]*\{[^}]*min-height:\s*44px/);
});

test('la variante ancrée du panneau : aucune position fixed, « Fermer », largeur et feuille basse', () => {
  const h = renderToStaticMarkup(createElement(PanneauLateral, { nom: 'Astre', libelle: 'Astre', icone: (() => null) as never, onFermer: noop, ancre: true }, 'corps'));
  assert.match(h, /class="panneau-lateral ancre"/);
  assert.match(h, /aria-label="Fermer"/);
  assert.doesNotMatch(h, /fixed/);
  const regle = css.match(/\.panneau-lateral\.ancre\s*\{([^}]*)\}/)![1];
  assert.doesNotMatch(regle, /position:\s*fixed/);
  assert.match(regle, /position:\s*absolute/);
  assert.match(regle, /min\(360px,\s*40vw\)/);
  assert.match(regle, /calc\(100% - 16px\)/);
  const tel = css.match(/@media \(max-width: 760px\) \{ \.panneau-lateral\.ancre \{([^}]*)\}/)![1];
  assert.match(tel, /max-height:\s*55%/);
  assert.doesNotMatch(tel, /fixed/);
  const sans = renderToStaticMarkup(createElement(PanneauLateral, { nom: 'Astre', libelle: 'Astre', icone: (() => null) as never, onFermer: noop }, 'corps'));
  assert.match(sans, /class="panneau-lateral"/);
});
