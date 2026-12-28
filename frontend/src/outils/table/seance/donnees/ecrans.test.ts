// The screens the addresses of the session of play answer with, rendered on the server (on the model of
// `ecrans/table/vue.test.ts`), and the registry of the page per session module (`modules.ts`).
//
// The five addresses:
//   /univers/:id/outils/table/seance                    the list         the generic screen of a tool, then the entry of the tool
//   /univers/:id/outils/table/seance/:cible             one session      the generic screen with a target, then the entry of the tool
//   /univers/:id/outils/table/seance/:cible/jeu         the game screen  its own screen, a surface
//   /univers/:id/outils/table/seance/:cible/affichage   the players'     its own screen, outside the frame
//   /table                                              the home of the app, outside the frame: it names no universe
//
// The screens are EMPTY: each renders one root that says which screen it is (`data-ecran`) and which session the address
// names (`data-seance`). The slice that fills a screen keeps both on its root; this test reads nothing else.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { createServer } from 'vite';

import { CLE_SEANCE_EXEMPLE, UNIVERS_EXEMPLE } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';
import { MODULES_SEANCE, OUTILS_SEANCE, ecransDuModule, moduleDeLaSorte, rassemblerModules, type OutilSeance } from '../modules';

const require = createRequire(import.meta.url);
const { createElement } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');

// The whole registry of the screens is loaded, as the site loads it: this test reads every source of the page.
const vite = await createServer({
  configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: resolve('frontend/src'),
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
});
const reg = (await vite.ssrLoadModule('./registre.ts')) as typeof import('../../../../registre');
const outils = (await vite.ssrLoadModule('./outils/registre.ts')) as typeof import('../../../registre');
const modes = (await vite.ssrLoadModule('./outils/table/seance/modes.ts')) as typeof import('../modes');
const { MemoryRouter, Route, Routes } = await import('react-router-dom');
test.after(() => vite.close());

const BASE = `/univers/${UNIVERS_EXEMPLE}/outils/table/seance`;
const CIBLE = CLE_SEANCE_EXEMPLE;

/** The screen the registry answers this address with, rendered where the router would render it. */
function rendre(adresse: string): string {
  const d = reg.declarationDe(adresse)!;
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [adresse] }, createElement(Routes, null, createElement(Route, { path: d.ecran.chemin, element: createElement(d.ecran.composant) }))),
  );
}

test('la liste des séances et la page d’une séance répondent par l’écran générique d’un outil, qui charge l’entrée de l’outil', async () => {
  const liste = reg.declarationDe(BASE)!;
  assert.equal(liste.ecran.chemin, '/univers/:id/outils/:module/:outil');
  assert.deepEqual([liste.nature, liste.outil, liste.arbre], ['documents', 'table/seance', false]);
  const une = reg.declarationDe(`${BASE}/${CIBLE}`)!;
  assert.equal(une.ecran.chemin, '/univers/:id/outils/:module/:outil/:cible');
  assert.deepEqual([une.nature, une.outil, une.arbre], ['documents', 'table/seance', false]);
  assert.equal(modes.CHEMIN_SEANCES, BASE.replace(String(UNIVERS_EXEMPLE), ':id'));

  // The generic screen reads the description of the tool, then asks the client registry for its entry: the same component for both addresses.
  const client = outils.outilClient('table/seance')!;
  assert.equal(client.nature, undefined);
  const Entree = (await client.charger()).default;
  const props = { universId: UNIVERS_EXEMPLE, description: {} as never };
  assert.equal(renderToStaticMarkup(createElement(Entree, props)), '<section class="seance-preparer" data-ecran="seance-liste"></section>');
  assert.equal(
    renderToStaticMarkup(createElement(Entree, { ...props, cible: CIBLE })),
    `<section class="seance-preparer" data-ecran="seance-preparer" data-seance="${CIBLE}"></section>`,
  );
});

test('la séance en jeu répond par son écran, une surface sur la ligne de l’outil, avec les deux modes', () => {
  const d = reg.declarationDe(`${BASE}/${CIBLE}/jeu`)!;
  assert.equal(d.ecran.chemin, modes.CHEMIN_SEANCE_JEU);
  assert.deepEqual([d.nature, d.outil, d.arbre], ['surface', 'table/seance', false]);
  assert.deepEqual(d.modes?.map((m) => [m.cle, m.libelle, m.chemin]), [
    ['preparer', 'Préparer', modes.CHEMIN_SEANCE_PREPARER],
    ['jouer', 'Jouer', modes.CHEMIN_SEANCE_JEU],
  ]);
  assert.match(rendre(`${BASE}/${CIBLE}/jeu`), new RegExp(`^<[a-z]+ [^>]*data-ecran="seance-jeu" data-seance="${CIBLE}"`));
});

test('l’écran des joueurs répond par son écran, hors du cadre, sans ligne de menu ni mode', () => {
  const d = reg.declarationDe(`${BASE}/${CIBLE}/affichage`)!;
  assert.equal(d.ecran.chemin, modes.CHEMIN_SEANCE_AFFICHAGE);
  assert.deepEqual([d.nature, d.outil, d.modes], ['diffuser', undefined, undefined]);
  assert.match(rendre(`${BASE}/${CIBLE}/affichage`), new RegExp(`^<[a-z]+ [^>]*data-ecran="seance-affichage" data-seance="${CIBLE}"`));
});

test('l’accueil de l’app répond à sa propre adresse, hors du cadre, sans univers, sans ligne de menu ni mode', () => {
  assert.equal(modes.CHEMIN_ACCUEIL_APP, '/table');
  const d = reg.declarationDe(modes.CHEMIN_ACCUEIL_APP)!;
  assert.equal(d.ecran.chemin, modes.CHEMIN_ACCUEIL_APP);
  assert.deepEqual([d.nature, d.outil, d.modes, d.arbre], ['diffuser', undefined, undefined, false]);
  assert.match(rendre(modes.CHEMIN_ACCUEIL_APP), /^<[a-z]+ [^>]*data-ecran="seance-accueil"/);
  // No other screen answers under it, and it shadows no address of a universe.
  assert.equal(reg.declarationDe('/table/autre'), undefined);
  assert.equal(reg.declarationDe(`${BASE}/${CIBLE}/jeu`)!.ecran.chemin, modes.CHEMIN_SEANCE_JEU);
});

test('les deux modes nomment la séance par le même paramètre : le cadre remplit l’adresse de l’un avec les paramètres de l’autre', () => {
  const parametres = (chemin: string): string[] => [...chemin.matchAll(/:([A-Za-z_]+)/g)].map((m) => m[1]!);
  assert.deepEqual(modes.MODES_SEANCE.map((m) => parametres(m.chemin)), [['id', 'cible'], ['id', 'cible']]);
  // « Préparer » is the GM's, outside Player mode; « Jouer » is open to whoever reads the session.
  assert.deepEqual(modes.MODES_SEANCE.map((m) => [m.role, m.horsModeJoueur]), [['mj', true], [undefined, undefined]]);
  assert.equal(outils.outilClient('table/seance')!.modes, modes.MODES_SEANCE);
});

test('le registre des écrans par module de séance : les phrases de chacun, la fiche de chaque entité, le dessin de chaque épisode chez les joueurs, le panneau de la course, un outil par système, aucune clé en double', () => {
  assert.deepEqual(OUTILS_SEANCE.map((o) => o.outil), ['swn/seance']);
  // The game system brings its pure rules (the play without a connection) and says who may make a cited roll: both loaded on demand.
  assert.deepEqual(OUTILS_SEANCE.map((o) => [typeof o.regles, typeof o.candidats]), [['function', 'function']]);
  // Every module says its sentences; the three entities have the GM's sheet; the three episodes draw themselves on the players' screen,
  // and the race has a panel of its own.
  assert.deepEqual(Object.keys(MODULES_SEANCE), ['table/fil', 'table/socle', 'swn/pj', 'swn/pnj', 'swn/vaisseau', 'swn/sol', 'swn/espace', 'swn/course', 'swn/carte']);
  const ENTITES = ['swn/pj', 'swn/pnj', 'swn/vaisseau'];
  const ATTENDUS: Record<string, string[]> = { 'swn/sol': ['phrases', 'vueJoueurs'], 'swn/espace': ['phrases', 'vueJoueurs'], 'swn/course': ['panneau', 'phrases', 'vueJoueurs'], 'swn/carte': ['vueJoueurs'] };
  for (const [cle, ecrans] of Object.entries(MODULES_SEANCE)) assert.deepEqual([cle, Object.keys(ecrans).sort()], [cle, ENTITES.includes(cle) ? ['panneau', 'phrases'] : (ATTENDUS[cle] ?? ['phrases'])]);
  // « Annulé : … » says again the gesture it takes back, in the words of the module that made it.
  const note = { modele: 'fil.noter', donnees: { texte: 'La grille est ouverte.' } };
  const redite = MODULES_SEANCE['table/fil']!.phrases!(note, {});
  assert.equal(redite, 'Note : « La grille est ouverte. »');
  assert.ok(MODULES_SEANCE['table/socle']!.phrases!({ modele: 'socle.annuler', donnees: { sorte: 'table/fil:noter', dit: note } }, {}).includes(redite));
  assert.equal(ecransDuModule('swn/duel'), undefined);
  assert.equal(ecransDuModule('toString'), undefined);

  const dire = () => 'une phrase';
  const outil = (cle: string, modules: OutilSeance['modules']): OutilSeance => ({ outil: cle, modules });
  const table = rassemblerModules({ 'table/fil': { phrases: dire } }, [outil('swn/seance', { 'swn/sol': {}, 'swn/pj': { phrases: dire } }), outil('autre/seance', { 'autre/duel': {} })]);
  assert.deepEqual(Object.keys(table), ['table/fil', 'swn/sol', 'swn/pj', 'autre/duel']);
  assert.equal(table['swn/pj']!.phrases, dire);
  assert.throws(() => rassemblerModules({}, [outil('swn/seance', { 'swn/sol': {} }), outil('autre/seance', { 'swn/sol': {} })]), /swn\/sol is registered twice/);
  assert.throws(() => rassemblerModules({ 'swn/sol': {} }, [outil('swn/seance', { 'swn/sol': {} })]), /registered twice/);
  assert.throws(() => rassemblerModules({}, [outil('swn/seance', {}), outil('swn/seance', {})]), /tool swn\/seance is registered twice/);
  assert.throws(() => rassemblerModules({}, [outil('swn/seance', { sol: {} })]), /not a module key/);
});

test('le module d’une sorte d’entrée se lit avant les deux points', () => {
  assert.equal(moduleDeLaSorte('swn/sol:tirer'), 'swn/sol');
  assert.equal(moduleDeLaSorte('table/socle:annuler'), 'table/socle');
  for (const autre of ['swn/sol', 'tirer', ':tirer', 'Swn/sol:tirer', '']) assert.equal(moduleDeLaSorte(autre), null, autre);
});
