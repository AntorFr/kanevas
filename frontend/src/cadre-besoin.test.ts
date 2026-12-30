// Registry and source of the frame (feature kanevas-navigation-univers-menu: B-161, B-170, AD-navigation-univers-1, 9, 10),
// written from the need: what the registry declares, which addresses it answers, and what the shell files may name.
//
// TEST PLAN
//   B-161 / AD-1 : E-30 (the table display) is `nature: 'diffuser'`; no screen has a `sansCadre` field and the word is gone from the sources;
//                  every other registered screen is `documents` (the only other nature this slice registers)
//   B-170 / AD-10: the registered addresses are exactly those of `main` (no address changes, none lost)
//   AD-9         : no source file of `frontend/src` is a universe sidebar; the shell files `Cadre`, `Barre`, `App` name no universe screen's address
//   exclusions   : an address of a universe screen is not matched by a pattern of another (the registry answers « Page introuvable. » nowhere new)
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { createServer } from 'vite';

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const reg = (await vite.ssrLoadModule('./registre.ts')) as typeof import('./registre');
test.after(() => vite.close());

// The addresses `main` registers, written out by hand from `main`.
const CHEMINS_DE_MAIN = [
  '/', '/administration/*', '/administration/bibliotheque', '/compte/jetons', '/demo-composants', '/systemes', '/systemes/:sid', '/systemes/:sid/acces-api',
  '/systemes/:sid/fiches/:fid', '/systemes/:sid/membres', '/systemes/:sid/parametres', '/systemes/:sid/types/:type', '/systemes/:sid/univers',
  '/univers/:id', '/univers/:id/:a/:b', '/univers/:id/acces-api', '/univers/:id/assistant', '/univers/:id/cartes', '/univers/:id/cartes/:cid',
  '/univers/:id/comptes-rendus', '/univers/:id/fiche/:fid', '/univers/:id/fiches/:type', '/univers/:id/historique', '/univers/:id/mediatheque',
  '/univers/:id/membres', '/univers/:id/outils/:module/:outil', '/univers/:id/outils/:module/:outil/:cible',
  '/univers/:id/outils/:module/:outil/:cible/interieur/:q/:r',  '/univers/:id/outils/:module/:outil/:cible/interieur/:q/:r/astre/:astre', '/univers/:id/outils/:module/:outil/:cible/reglages', '/univers/:id/outils/battlemap/assets',
  '/univers/:id/outils/battlemap/cartes/:cid/affichage', '/univers/:id/outils/battlemap/cartes/:cid/jeu', '/univers/:id/parametres',
  '/univers/:id/recherche', '/univers/:id/systeme', '/univers/nouveau',
  // Added by `main` after the epic's start (kanevas-sons): the sound libraries and the table of a sheet.
  '/sons', '/sons/:cle', '/systemes/:sid/sons', '/systemes/:sid/sons/:cle', '/univers/:id/fiches/:fid/table', '/univers/:id/sons', '/univers/:id/sons/:cle',
  // Added by the second provider's feature: « Mon compte » (E-connexion-2, AD-menu-6).
  '/compte',
  // Added by the session of play (epic kanevas-table): the game screen and the players' screen of a session.
  '/univers/:id/outils/table/seance/:cible/affichage', '/univers/:id/outils/table/seance/:cible/jeu',
];

const sources = (dossier: string): string[] => readdirSync(dossier, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? sources(join(dossier, e.name)) : /\.(tsx?|css)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [join(dossier, e.name)] : []);

test('E-30, l’écran des joueurs d’une séance et l’accueil de l’app sont déclarés diffuser, et eux seuls', () => {
  const diffuses = reg.ecrans.filter((e) => e.nature === 'diffuser').map((e) => e.chemin);
  assert.deepEqual(diffuses, ['/univers/:id/outils/battlemap/cartes/:cid/affichage', '/table', '/univers/:id/outils/table/seance/:cible/affichage']);
  assert.equal(reg.declarationDe('/univers/7/outils/battlemap/cartes/3/affichage')!.nature, 'diffuser');
  assert.equal(reg.declarationDe('/univers/7/outils/table/seance/une-seance/affichage')!.nature, 'diffuser');
});

test('un écran sans nature déclarée est un écran documents', () => {
  assert.equal(reg.declarationDe('/univers/7/membres')!.nature, 'documents');
  assert.equal(reg.declarationDe('/univers/7')!.nature, 'documents');
  assert.equal(reg.declarationDe('/univers/7/cartes')!.nature, 'documents');
});

test('le champ sansCadre n’existe plus : ni sur un écran, ni dans un fichier source', () => {
  assert.ok(reg.ecrans.every((e) => !Object.keys(e).includes('sansCadre')));
  const mot = ['sans', 'Cadre'].join('');
  const fautifs = sources(import.meta.dirname).filter((f) => readFileSync(f, 'utf8').includes(mot));
  assert.deepEqual(fautifs, []);
});

test('les adresses enregistrées sont celles de main : aucune perdue, aucune ajoutée hors l’écran de démonstration de la surface, les deux écrans de la séance et l’accueil de l’app (AD-menu-6)', () => {
  assert.deepEqual(reg.ecrans.map((e) => e.chemin).sort(), [...CHEMINS_DE_MAIN, '/univers/:id/demo-surface', '/table'].sort());
});

test('chaque adresse de main répond encore à une adresse concrète', () => {
  for (const [adresse, motif] of [
    ['/univers/3/fiche/12', '/univers/:id/fiche/:fid'], ['/univers/3/fiches/lieux', '/univers/:id/fiches/:type'], ['/univers/3/cartes', '/univers/:id/cartes'],
    ['/univers/3/mediatheque', '/univers/:id/mediatheque'], ['/univers/3/historique', '/univers/:id/historique'], ['/univers/3/acces-api', '/univers/:id/acces-api'],
    ['/univers/3/comptes-rendus', '/univers/:id/comptes-rendus'], ['/univers/3/recherche', '/univers/:id/recherche'], ['/compte/jetons', '/compte/jetons'],
  ] as const) {
    assert.equal(reg.declarationDe(adresse)!.ecran.chemin, motif, adresse);
    assert.equal(reg.ecranEnregistre(adresse), true);
  }
  assert.equal(reg.ecranEnregistre('/univers/3/n-existe/pas/du/tout/ici'), false);
});

test('aucun fichier source ne dessine la barre latérale d’un univers', () => {
  const noms = sources(import.meta.dirname).map((f) => f.slice(import.meta.dirname.length + 1));
  assert.deepEqual(noms.filter((n) => /^items\.tsx?$|barre-univers|barre-laterale|BarreUnivers/i.test(n)), []);
  const barre = readFileSync(join(import.meta.dirname, 'Barre.tsx'), 'utf8');
  assert.ok(!new RegExp(['ITEMS', 'UNIVERS'].join('_') + '|' + ['items', 'Lore'].join('')).test(barre), 'Barre.tsx ne porte plus les lignes d’un univers');
});

test('Cadre, Barre et App ne nomment l’adresse d’aucun écran de l’univers', () => {
  const segments = ['cartes', 'membres', 'parametres', 'historique', 'mediatheque', 'comptes-rendus', 'acces-api', 'recherche', 'fiches', 'fiche'];
  for (const fichier of ['Cadre.tsx', 'Barre.tsx', 'App.tsx']) {
    const texte = readFileSync(join(import.meta.dirname, fichier), 'utf8');
    for (const s of segments) {
      assert.ok(!new RegExp('[\'"`]/[^\'"`]*\\b' + s + '\\b[^\'"`]*[\'"`]').test(texte), `${fichier} nomme une adresse « …/${s} »`);
      assert.ok(!new RegExp('/univers/\\$\\{[^}]*\\}/' + s + '\\b').test(texte), `${fichier} compose une adresse « /univers/…/${s} »`);
    }
  }
});
