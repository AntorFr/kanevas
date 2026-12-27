// kanevas-navigation-univers-ouverture-rapide-palette: E-44 palette, written from the exit criterion and docs/charte.md
// (« Quick opening »): the active-line rule, the pure helpers, the rendered states and the source rules.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const React = require('react');
const uses = React.useSyncExternalStore;
React.useSyncExternalStore = (s: never, g: never) => uses(s, g, g);
const { createElement } = React as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');

const vite = await createServer({ configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const m = (await vite.ssrLoadModule('./ouverture-rapide.tsx')) as typeof import('./ouverture-rapide');
test.after(() => vite.close());

const { deplacerActif, libelleRecherche, decouper, OuvertureRapide } = m;
const ICONE = (() => null) as never;
const ligne = (libelle: string, phrase = '') => ({ cle: libelle, libelle, phrase, icone: ICONE, chemin: '/x' }) as never;
const GROUPES = [
  { titre: 'Outils' as const, lignes: [ligne('Galaxie', 'Cartes du ciel'), ligne('Cartes')] },
  { titre: 'Fonctions' as const, lignes: [ligne('Mes univers')] },
];
const noop = () => {};
const rendre = (o: Record<string, unknown> = {}) =>
  renderToStaticMarkup(createElement(OuvertureRapide, { universId: 1, saisie: '', groupes: GROUPES, fiches: [], etatFiches: 'inactif', onSaisie: noop, onChoix: noop, onFermer: noop, ...o } as never));

test('deplacerActif : ↓ avance, boucle en bas', () => {
  assert.equal(deplacerActif(3, 0, 'ArrowDown'), 1);
  assert.equal(deplacerActif(3, 2, 'ArrowDown'), 0);
});
test('deplacerActif : ↑ recule, boucle en haut', () => {
  assert.equal(deplacerActif(3, 2, 'ArrowUp'), 1);
  assert.equal(deplacerActif(3, 0, 'ArrowUp'), 2);
});
test('deplacerActif : une seule ligne reste sur elle-même', () => {
  assert.equal(deplacerActif(1, 0, 'ArrowDown'), 0);
  assert.equal(deplacerActif(1, 0, 'ArrowUp'), 0);
});
test('deplacerActif : liste vide, aucune ligne active', () => {
  assert.equal(deplacerActif(0, null, 'ArrowDown'), null);
  assert.equal(deplacerActif(0, 0, 'ArrowUp'), null);
});
test('deplacerActif : une autre touche ne bouge rien', () => {
  assert.equal(deplacerActif(3, 1, 'a'), 1);
});

test('libelleRecherche : guillemets français, apostrophe typographique, mots coupés à 40', () => {
  assert.equal(libelleRecherche('  elfe '), 'Chercher « elfe » dans tout l’univers');
  const quarante = 'a'.repeat(40);
  assert.equal(libelleRecherche(quarante), `Chercher « ${quarante} » dans tout l’univers`);
  assert.equal(libelleRecherche(quarante + 'b'), `Chercher « ${quarante}… » dans tout l’univers`);
});

test('decouper : casse et accents ignorés, texte d’origine rendu', () => {
  assert.deepEqual(decouper('Château Élan', 'elan'), { avant: 'Château ', trouve: 'Élan', apres: '' });
  assert.deepEqual(decouper('Le CHATEAU fort', 'château'), { avant: 'Le ', trouve: 'CHATEAU', apres: ' fort' });
  assert.equal(decouper('Galaxie', 'zzz'), null);
  assert.equal(decouper('Galaxie', '  '), null);
});

test('rendu : dialogue modal nommé, combobox, listbox de groupes dans l’ordre Outils, Fonctions', () => {
  const h = rendre();
  assert.match(h, /role="dialog"[^>]*aria-modal="true"[^>]*aria-label="Ouvrir…"|aria-label="Ouvrir…"[^>]*aria-modal="true"/);
  assert.match(h, /role="combobox"/);
  assert.match(h, /maxLength="100"/);
  assert.match(h, /placeholder="Outil, fonction ou fiche…"/);
  assert.equal((h.match(/role="group"/g) ?? []).length, 2);
  assert.ok(h.indexOf('Outils') < h.indexOf('Fonctions'));
  assert.equal((h.match(/role="option"/g) ?? []).length, 3);
  assert.match(h, /aria-selected="true"/);
  assert.equal((h.match(/aria-selected="true"/g) ?? []).length, 1);
  assert.doesNotMatch(h, /Chercher «/);
  assert.doesNotMatch(h, /Fiches/);
});

test('rendu : la ligne de recherche suit les groupes, mots coupés', () => {
  const h = rendre({ saisie: 'ga', etatFiches: 'pret' });
  assert.match(h, /Chercher « ga » dans tout l’univers/);
  assert.ok(h.indexOf('Fonctions') < h.indexOf('Fiches') && h.indexOf('Fiches') < h.indexOf('Chercher «'));
});

test('rendu chargement : lignes locales, bande sous Fiches, pas de « Aucun résultat. »', () => {
  const h = rendre({ saisie: 'ga', etatFiches: 'chargement' });
  assert.match(h, /role="progressbar"[^>]*aria-label="Recherche des fiches"/);
  assert.doesNotMatch(h, /aria-valuenow/);
  assert.ok(h.indexOf('Fiches') < h.indexOf('progressbar'));
  assert.match(h, /laxie/);
  assert.doesNotMatch(h, /Aucun résultat/);
});

test('rendu chargement sans outil ni fonction : ni Outils ni Fonctions, Fiches, bande, recherche active', () => {
  const h = rendre({ saisie: 'zz', groupes: [], etatFiches: 'chargement' });
  assert.doesNotMatch(h, /Outils|Fonctions/);
  assert.match(h, /Fiches/);
  assert.match(h, /progressbar/);
  assert.match(h, /Chercher « zz » dans tout l’univers/);
  assert.match(h, /aria-selected="true"/);
  assert.doesNotMatch(h, /Aucun résultat/);
});

test('rendu vide : « Aucun résultat. » seulement une fois la réponse reçue', () => {
  const h = rendre({ saisie: 'zz', groupes: [], etatFiches: 'pret' });
  assert.match(h, /<p[^>]*role="status"[^>]*>Aucun résultat\.<\/p>/);
  assert.doesNotMatch(h, /progressbar/);
});

test('rendu échec : « La recherche a échoué. » et les outils/fonctions restent listés', () => {
  const h = rendre({ saisie: 'ga', etatFiches: 'echec' });
  assert.match(h, /La recherche a échoué\./);
  assert.match(h, /laxie/);
  assert.doesNotMatch(h, /Aucun résultat/);
});

test('rendu : aucun état de stockage ni saisie conservée, champ contrôlé par la saisie reçue', () => {
  assert.match(rendre({ saisie: 'abc' }), /value="abc"/);
});

const sansCommentaires = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
test('source : le composant ne nomme aucun chemin, n’appelle ni fetch ni lire, n’écrit aucun stockage', () => {
  const src = sansCommentaires(readFileSync(new URL('./ouverture-rapide.tsx', import.meta.url), 'utf8'));
  assert.doesNotMatch(src, /\/api\/|\/univers\//);
  assert.doesNotMatch(src, /\bfetch\s*\(|\blire\s*\(|from '\.\.\/api'/);
  assert.doesNotMatch(src, /localStorage|sessionStorage|indexedDB|setTimeout/);
});
test('source : aucune couleur hexadécimale dans les CSS de la palette, de la bande et de la touche', () => {
  for (const f of ['ouverture-rapide', 'bande-attente', 'touche']) {
    const css = sansCommentaires(readFileSync(new URL(`./${f}.css`, import.meta.url), 'utf8'));
    assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(/, f);
  }
});

test('rendu échec : le message est dans le groupe « Fiches », sous son titre, avant la ligne de recherche', () => {
  const h = rendre({ saisie: 'ga', etatFiches: 'echec' });
  const titre = h.indexOf('>Fiches<');
  const echec = h.indexOf('La recherche a échoué.');
  const recherche = h.indexOf('Chercher «');
  assert.ok(titre > 0 && echec > titre && recherche > echec, `${titre} ${echec} ${recherche}`);
  assert.ok(h.indexOf('>Fonctions<') < titre);
});

test('rendu vide : « Aucun résultat. » en tête de la liste, sans en-tête « Fiches », avant la ligne de recherche', () => {
  const h = rendre({ saisie: 'zz', groupes: [], etatFiches: 'pret' });
  assert.doesNotMatch(h, />Fiches</);
  assert.ok(h.indexOf('Aucun résultat.') > 0 && h.indexOf('Aucun résultat.') < h.indexOf('Chercher «'));
});

test('rendu fiche : type au singulier, « alias : x » seulement quand l’alias a répondu', () => {
  const fiche = (id: number, extra: Record<string, unknown> = {}) => ({ id, titre: `Fiche ${id}`, type: 'personnage', ...extra });
  const h = rendre({ saisie: 'x', etatFiches: 'pret', fiches: [fiche(1, { aliasTrouve: 'Le Borgne' }), fiche(2)] });
  assert.match(h, /alias : Le Borgne/);
  assert.equal(h.match(/alias :/g)?.length, 1);
  assert.match(h, />Fiches</);
});

test('rendu fiche : icône nue de 16 px comme les outils, titre sans flex:1, type juste après le titre (pas de vignette)', () => {
  const h = rendre({ saisie: 'a', etatFiches: 'pret', fiches: [{ id: 7, titre: 'Un titre très long '.repeat(8), type: 'personnage' }] });
  const ligneFiche = h.slice(h.indexOf('>Fiches<'), h.indexOf('aria-label="Recherche"'));
  assert.doesNotMatch(h, /vignette-fiche/);
  assert.match(ligneFiche, /<svg[^>]*width="16"[^>]*height="16"/);
  assert.match(ligneFiche, /class="ouverture-nom ouverture-titre-fiche"/);
  assert.doesNotMatch(ligneFiche, /ouverture-coupe/);
  assert.ok(ligneFiche.indexOf('ouverture-titre-fiche') < ligneFiche.indexOf('ouverture-type'));
  const css = readFileSync(new URL('./ouverture-rapide.css', import.meta.url), 'utf8');
  assert.match(css, /\.ouverture-titre-fiche\s*\{[^}]*flex:\s*0 1 auto[^}]*text-overflow:\s*ellipsis/);
});
