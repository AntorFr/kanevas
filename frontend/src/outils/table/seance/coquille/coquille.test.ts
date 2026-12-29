// The shell of the game screen, rendered on the server on the example session, outside a surface frame: the bar is then
// drawn in place. What is tried here: the markup of each state of the opening, the tab the address names, the ONE series of
// surface commands, the places left empty, and the two measures of the sheet. The real frame, the real sizes and the
// gestures are tried in a browser (`coquille-dom.test.ts`).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { createServer } from 'vite';

import { SEANCE_EXEMPLE } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { CLE_SEANCE_EXEMPLE, UNIVERS_EXEMPLE } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';
import type { Ouverture } from '../donnees/contexte';
import type { CoquilleOutil, RegistreCoquille } from './registre';

const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');

// The root of the server is this folder, and each module is named by its file: the test reaches what the shell imports, no more.
const vite = await createServer({
  configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname,
  server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
});
const { Coquille } = (await vite.ssrLoadModule('./coquille.tsx')) as typeof import('./coquille');
const { rassemblerCoquille } = (await vite.ssrLoadModule('./registre.ts')) as typeof import('./registre');
const { seanceDuPaquet } = (await vite.ssrLoadModule('./acces-essai.ts')) as typeof import('./acces-essai');
const { FournisseurSeanceTenue, tenueFixe } = (await vite.ssrLoadModule('../donnees/contexte.tsx')) as typeof import('../donnees/contexte');
const { MemoryRouter } = await import('react-router-dom');
test.after(() => vite.close());

const ADRESSE = `/univers/${UNIVERS_EXEMPLE}/outils/table/seance/${CLE_SEANCE_EXEMPLE}/jeu`;
const charger = async () => ({ default: () => null });
const Icone = (() => null) as never;
const VIDE = rassemblerCoquille({}, []);
const ouverte = (lecteur?: Parameters<typeof seanceDuPaquet>[1]): Ouverture => ({ etat: 'ouverte', ...seanceDuPaquet(SEANCE_EXEMPLE.paquet, lecteur) });

/** The shell at an address, under a session held as given (none: no provider at all). */
function rendre(requete = '', ouverture: Ouverture | null = ouverte(), registre: RegistreCoquille = VIDE): string {
  const coquille = h(Coquille, { univers: String(UNIVERS_EXEMPLE), cible: CLE_SEANCE_EXEMPLE, registre });
  return renderToStaticMarkup(h(MemoryRouter, { initialEntries: [ADRESSE + requete] }, ouverture ? h(FournisseurSeanceTenue, { tenue: tenueFixe(ouverture) }, coquille) : coquille));
}
const compter = (html: string, motif: RegExp): number => [...html.matchAll(motif)].length;
const onglets = (html: string): string[] => [...html.matchAll(/<button type="button" role="tab"[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]!);
const choisi = (html: string): string[] => [...html.matchAll(/<button type="button" role="tab"[^>]*aria-selected="true"[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]!);

test('la coquille sur la séance d’exemple : la racine de la table, la barre, cinq onglets, le centre et la place de la colonne, vides', () => {
  const html = rendre();
  assert.match(html, /^<div data-onglet="notes" data-ouverture="ouverte" class="ts-racine ts-coquille"><div class="ts-coquille-tete"><div class="ts-barre">/);
  assert.deepEqual(onglets(html), ['Notes', 'Personnages', 'Combat', 'Vaisseaux', 'Carte']);
  assert.deepEqual(choisi(html), ['Notes']);
  assert.match(html, /<div class="ts-barre-gauche"><\/div><div class="ts-barre-onglets"><div class="onglets-liste" role="tablist" aria-label="Parties de la séance">/);
  // The centre is the place the tab controls; nothing of a game is drawn in it, nor in the column.
  assert.match(html, /<div class="ts-corps"><main class="ts-centre"><div class="ts-partie" role="tabpanel" id="seance-panneau-notes" aria-labelledby="seance-onglet-notes"><\/div><\/main><aside class="ts-colonne ts-colonne-vide" aria-label="Régie de la séance"><\/aside><\/div><\/div>$/);
  assert.match(html, /id="seance-onglet-notes" aria-selected="true" aria-controls="seance-panneau-notes" tabindex="0"/);
  // No text of the session is drawn by the shell itself.
  assert.doesNotMatch(html, new RegExp(SEANCE_EXEMPLE.paquet.seance.titre));
});

test('l’onglet suit ?onglet= ; un onglet inconnu, ou que la séance ne montre pas, rend le premier', () => {
  const combat = rendre('?onglet=combat');
  assert.deepEqual(choisi(combat), ['Combat']);
  assert.match(combat, /^<div data-onglet="combat" /);
  assert.match(combat, /role="tabpanel" id="seance-panneau-combat" aria-labelledby="seance-onglet-combat"/);
  assert.deepEqual(choisi(rendre('?mode=joueur&onglet=carte')), ['Carte']);
  for (const autre of ['?onglet=journal', '?onglet=course', '?onglet=']) assert.deepEqual(choisi(rendre(autre)), ['Notes'], autre);
  // One tab stop: the tab shown.
  assert.equal(compter(combat, /role="tab"[^>]*tabindex="0"/g), 1);
  assert.equal(compter(combat, /role="tab"[^>]*tabindex="-1"/g), 4);
});

test('« Course » : un sixième onglet quand une partie dit que la séance a une course, et seulement alors', () => {
  const course: CoquilleOutil = { parties: [{ onglet: 'course', charger, presente: (s) => s.preparation.elements.some((e) => e.genre === 'swn/course') }] };
  const registre = rassemblerCoquille({}, [{ outil: 'swn/seance', coquille: course }]);
  assert.deepEqual(onglets(rendre('', ouverte(), registre)), ['Notes', 'Personnages', 'Combat', 'Vaisseaux', 'Course', 'Carte']);
  assert.deepEqual(choisi(rendre('?onglet=course', ouverte(), registre)), ['Course']);
  const sans: Ouverture = { etat: 'ouverte', ...seanceDuPaquet({ ...SEANCE_EXEMPLE.paquet, elements: SEANCE_EXEMPLE.paquet.elements.filter((e) => e.genre !== 'swn/course') }) };
  assert.deepEqual(onglets(rendre('?onglet=course', sans, registre)), ['Notes', 'Personnages', 'Combat', 'Vaisseaux', 'Carte']);
  assert.deepEqual(choisi(rendre('?onglet=course', sans, registre)), ['Notes']);
  // Before the session is open nobody knows: five tabs, and the address is left as it is.
  assert.deepEqual(onglets(rendre('?onglet=course', { etat: 'ouverture' }, registre)), ['Notes', 'Personnages', 'Combat', 'Vaisseaux', 'Carte']);
});

test('une seule série de commandes de surface est montée, par la coquille ; une seule liste d’onglets, un seul centre', () => {
  const registre = rassemblerCoquille(
    { parties: [{ onglet: 'notes', charger }, { onglet: 'combat', charger }], panneaux: [{ cle: 'des-et-journal', charger, touche: { nom: 'Dés et journal', icone: Icone } }], scene: charger, regie: charger },
    [],
  );
  for (const html of [rendre(), rendre('?onglet=combat', ouverte(), registre), rendre('', { etat: 'ouverture' }), rendre('', { etat: 'echec', code: 'indisponible' })]) {
    assert.equal(compter(html, /class="commandes-surface-sur-place"/g), 1);
    assert.equal(compter(html, /aria-label="Commandes"/g), 1);
    assert.equal(compter(html, /role="tablist"/g), 1);
    assert.equal(compter(html, /role="tabpanel"/g), 1);
    assert.equal(compter(html, /<main /g), 1);
  }
  // It sits in the bar, at the right, after the keys.
  assert.match(rendre(), /<div class="ts-barre-droite"><button type="button" class="ts-touche ts-icone ts-fantome" aria-label="Cacher ce qui est au MJ, pour montrer la tablette aux joueurs" aria-pressed="false">.*?<\/button><div class="commandes-surface-sur-place">/);
});

test('la barre : la touche qui rend la tablette montrable, puis une touche par panneau qui en demande une, nommée', () => {
  const registre = rassemblerCoquille({ panneaux: [
    { cle: 'des-et-journal', charger, touche: { nom: 'Dés et journal', icone: Icone }, auMj: true },
    { cle: 'scenes', charger },
    { cle: 'compte-rendu', charger, touche: { nom: 'Compte rendu', icone: Icone } },
  ] }, []);
  const html = rendre('', ouverte(), registre);
  const touches = [...html.matchAll(/<button type="button" class="(ts-touche[^"]*)" aria-label="([^"]*)"( aria-pressed="[a-z]+")?( aria-expanded="[a-z]+")?>/g)].map((m) => [m[2], m[1], (m[3] ?? m[4] ?? '').trim()]);
  assert.deepEqual(touches, [
    ['Cacher ce qui est au MJ, pour montrer la tablette aux joueurs', 'ts-touche ts-icone ts-fantome', 'aria-pressed="false"'],
    ['Dés et journal', 'ts-touche ts-icone ts-fantome', 'aria-expanded="false"'],
    ['Compte rendu', 'ts-touche ts-icone ts-fantome', 'aria-expanded="false"'],
  ]);
  // Never the name of the frame's « Mode Joueur »: the reader stays the GM.
  assert.doesNotMatch(html, /Mode Joueur|Mode joueur/);
});

test('pendant l’ouverture, et quand la séance ne s’ouvre pas : la coquille garde ses places, le centre le dit', () => {
  for (const html of [rendre('', null), rendre('', { etat: 'ouverture' })]) {
    assert.match(html, /^<div data-onglet="notes" data-ouverture="ouverture" class="ts-racine ts-coquille">/);
    assert.match(html, /<p class="ts-message" role="status">Ouverture de la séance…<\/p><\/div><\/main><aside class="ts-colonne ts-colonne-vide"/);
    assert.deepEqual(onglets(html), ['Notes', 'Personnages', 'Combat', 'Vaisseaux', 'Carte']);
    assert.doesNotMatch(html, /montrer la tablette/);
  }
  for (const code of ['indisponible', 'invalide', 'seance_perimee'] as const) {
    const html = rendre('?onglet=combat', { etat: 'echec', code });
    assert.match(html, /^<div data-onglet="combat" data-ouverture="echec" class="ts-racine ts-coquille">/);
    assert.match(html, /<div class="ts-message" role="alert"><p>Impossible d’ouvrir la séance\.<\/p><button type="button" class="ts-touche ts-libelle">.*?Réessayer<\/button><\/div>/);
    assert.doesNotMatch(html, new RegExp(code));
  }
});

test('une séance introuvable pour ce lecteur, et un lecteur qui n’en est pas le MJ : « Page introuvable. », sans rien de la table', () => {
  for (const html of [rendre('', { etat: 'echec', code: 'introuvable' }), rendre('', ouverte({ role: 'joueur' }))]) {
    assert.match(html, /<h1>Page introuvable\.<\/h1>/);
    assert.doesNotMatch(html, /ts-coquille|role="tab"|commandes-surface/);
  }
});

test('les mesures : une barre de 65 px, filet compris, une colonne de 344 px, et aucune couleur dans la feuille', () => {
  const css = readFileSync(new URL('./coquille.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const regle = (selecteur: string): string => {
    const m = css.match(new RegExp(`(?:^|\\})\\s*${selecteur.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
    return m ? m[1]!.trim() : assert.fail(`no rule ${selecteur}`);
  };
  assert.equal(regle('.ts-coquille, .ts-coquille-cadre'), '--ts-h-barre: 65px; --ts-l-colonne: 344px;');
  // Under the frame the row of the bar takes the same height.
  assert.equal(regle('.ts-coquille-cadre'), '--h-centre: var(--ts-h-barre);');
  // Between two pixels, a line of no width still draws one: the line of a tab that is not chosen is not there at all.
  assert.match(regle('.ts-barre-onglets .onglets-liste [role="tab"]::after'), /visibility: hidden;/);
  assert.match(regle('.ts-barre-onglets .onglets-liste [role="tab"][aria-selected="true"]::after'), /visibility: visible;/);
  const tete = regle('.ts-coquille-tete');
  assert.match(tete, /box-sizing: border-box;/);
  assert.match(tete, /height: calc\(var\(--haut, 0px\) \+ var\(--ts-h-barre\)\);/);
  assert.match(tete, /border-bottom: 1px solid var\(--trait-barre\);/);
  const colonne = regle('.ts-colonne');
  assert.match(colonne, /flex: none;/);
  assert.match(colonne, /box-sizing: border-box;/);
  assert.match(colonne, /width: var\(--ts-l-colonne\);/);
  // The centre is positioned (a panel lays itself over it, never over the column) and takes what remains.
  assert.match(regle('.ts-centre'), /flex: 1 1 auto; min-width: 0; position: relative;/);
  // A tab is a target of a finger.
  assert.match(regle('.ts-barre-onglets .onglets-liste [role="tab"]'), /min-width: var\(--cible\); min-height: var\(--cible\);/);
  // Colours come from the palette, sizes of text from the tokens; nothing is transparent.
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|\boklch\(|color-mix\(|opacity/);
  for (const m of css.matchAll(/font(?:-size)?:\s*([^;]+);/g)) assert.match(m[1]!, /var\(--t-1[4-9]\)/, m[0]);
});
