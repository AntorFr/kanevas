// kanevas-outils-sans-systeme-ecran-jeton (B-sans-systeme-2, AD-sans-systeme-2): the rule that greys a tool box, without a
// browser. Expectations are the literals of docs/systemes/api/jetons.md (« An unavailable tool »).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { casesOutils, raisonIndisponible, type FormeAcces, type OutilOffrable, type UniversChoix } from './format';

// Antor: GM of 1 (no system) and 2 (with a system), player of 3.
const UNIVERS: UniversChoix[] = [
  { id: 1, cle: 'brume', nom: 'Brume', role: 'mj' },
  { id: 2, cle: 'eneria', nom: 'Éneria', role: 'mj' },
  { id: 3, cle: 'landes', nom: 'Les Landes', role: 'joueur' },
];
const outil = (cle: string, univers: number[], demande: string[] | null): OutilOffrable => ({
  cle, libelle: cle, module: 'm', libelleModule: 'Module', univers, demande,
});
const PARTOUT = outil('partout', [1, 2], null);
const SYSTEME = outil('systeme', [2], []);
const NOMME = outil('nomme', [], ['Alpha', 'Bêta']);

const liste = (l: FormeAcces['liste']): FormeAcces => ({ tous: false, niveauTous: 'ecriture', exceptions: {}, liste: l });
const tous = (exceptions: FormeAcces['exceptions'] = {}): FormeAcces => ({ tous: true, niveauTous: 'ecriture', exceptions, liste: {} });
const raison = (o: OutilOffrable, f: FormeAcces, admin = false) => raisonIndisponible(o, f, UNIVERS, admin);

test('aucun univers atteint : « Choisissez d’abord un univers. » (liste à « — », ou tous exceptés)', () => {
  const attendu = 'Choisissez d’abord un univers.';
  assert.equal(raison(PARTOUT, liste({})), attendu);
  assert.equal(raison(PARTOUT, liste({ 1: 'aucun', 2: 'aucun' })), attendu);
  assert.equal(raison(PARTOUT, tous({ 1: 'aucun', 2: 'aucun', 3: 'aucun' })), attendu);
});

test('MJ d’aucun univers choisi : la raison le dit, et au compte sur E-5', () => {
  assert.equal(raison(SYSTEME, liste({ 3: 'lecture' })), 'Vous n’êtes MJ d’aucun des univers choisis.');
  assert.equal(raison(SYSTEME, liste({ 3: 'lecture' }), true), 'Ce compte n’est MJ d’aucun des univers choisis.');
  assert.equal(raison(PARTOUT, tous({ 1: 'aucun', 2: 'aucun' })), 'Vous n’êtes MJ d’aucun des univers choisis.');
});

test('un outil disponible dans un seul des univers atteints est disponible, en lecture aussi', () => {
  assert.equal(raison(SYSTEME, liste({ 1: 'ecriture', 2: 'lecture' })), null);
  assert.equal(raison(SYSTEME, tous()), null);
  assert.equal(raison(SYSTEME, tous({ 1: 'aucun', 2: 'lecture' })), null);
});

test('l’outil demande un système : n’importe lequel, ou ceux qu’il nomme', () => {
  assert.equal(raison(SYSTEME, liste({ 1: 'ecriture' })), 'Demande un univers qui a un système de jeu.');
  assert.equal(raison(SYSTEME, tous({ 2: 'aucun' })), 'Demande un univers qui a un système de jeu.');
  assert.equal(raison(NOMME, liste({ 1: 'ecriture' })), 'Demande un univers dont le système de jeu est Alpha ou Bêta.');
});

const cases = (voulus: string[], portes: string[], f: FormeAcces, offrables = [PARTOUT, SYSTEME], univers = UNIVERS) =>
  casesOutils(offrables, voulus, portes, f, univers, false).map((c) => ({ cle: c.outil.cle, coche: c.coche, grise: c.indisponible, detail: c.detail }));

test('une case cochée devenue indisponible est décochée, et revient cochée avec son univers', () => {
  assert.deepEqual(cases(['systeme'], [], liste({ 1: 'ecriture' }))[1],
    { cle: 'systeme', coche: false, grise: true, detail: 'Module · Demande un univers qui a un système de jeu.' });
  assert.deepEqual(cases(['systeme'], [], liste({ 1: 'ecriture', 2: 'ecriture' }))[1],
    { cle: 'systeme', coche: true, grise: false, detail: 'Module' });
});

test('un outil porté devenu indisponible reste coché avec sa raison ; décoché, il est grisé comme un autre', () => {
  assert.deepEqual(cases(['systeme'], ['systeme'], liste({ 1: 'ecriture' }))[1],
    { cle: 'systeme', coche: true, grise: false, detail: 'Module · Demande un univers qui a un système de jeu.' });
  assert.deepEqual(cases([], ['systeme'], liste({ 1: 'ecriture' }))[1],
    { cle: 'systeme', coche: false, grise: true, detail: 'Module · Demande un univers qui a un système de jeu.' });
});

test('un compte MJ d’aucun univers ne voit que les outils que son jeton porte', () => {
  const joueur = [UNIVERS[2]];
  const offrables = [outil('partout', [], null), outil('systeme', [], [])];
  assert.deepEqual(cases(['partout'], [], tous(), offrables, joueur), []);
  assert.deepEqual(cases(['systeme'], ['systeme'], tous(), offrables, joueur).map((c) => [c.cle, c.coche]), [['systeme', true]]);
});

test('un outil porté que le serveur ne connaît plus reste listé par sa clé, coché', () => {
  assert.deepEqual(cases(['vieux/outil'], ['vieux/outil'], tous(), [], UNIVERS).map((c) => [c.cle, c.coche, c.grise]), [['vieux/outil', true, false]]);
});
