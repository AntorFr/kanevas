// kanevas-espace-systeme-barre-contexte (B-141 à B-143, E-15, AD-espace-systeme-1/4/5) : règle d'atterrissage, entrées par rôle, filtre du registre.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createServer } from 'vite';

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const regles = (await vite.ssrLoadModule('./systeme-regles.ts')) as typeof import('./systeme-regles');
const items = (await vite.ssrLoadModule('./items.ts')) as typeof import('./items');
const contexte = (await vite.ssrLoadModule('./systeme-contexte.tsx')) as typeof import('./systeme-contexte');
const registre = (await vite.ssrLoadModule('./registre.ts')) as typeof import('./registre');
const cadre = (await vite.ssrLoadModule('./Cadre.tsx')) as typeof import('./Cadre');
test.after(() => vite.close());

type Sys = import('./types').SystemeComplet;
const mot = (type: string, pluriel: string) => ({ type, singulier: type, pluriel, nouveau: '', icone: 'ship' });
const base = { id: 7, nom: 'Zeta', mesUnivers: [], types: [{ type: 'lieu', active: true }, { type: 'vaisseau', active: true }, { type: 'note', active: false }], mots: [mot('lieu', 'Lieux'), mot('vaisseau', 'Vaisseaux'), mot('note', 'Notes')] };
const sys = (o: Record<string, unknown>) => ({ ...base, ...o }) as unknown as Sys;
const mj = sys({ peutEcrire: true, fiches: [] });
const joueur = sys({ peutEcrire: false, fiches: [], mesUnivers: [{ id: 1, nom: 'U', role: 'joueur' }] });
const mjUnivers = sys({ peutEcrire: false, fiches: [], mesUnivers: [{ id: 1, nom: 'U', role: 'mj' }] });
const adminSeul = sys({ peutEcrire: false });
const sansType = (s: Sys) => ({ ...s, types: s.types.map((t) => ({ ...t, active: false })) }) as Sys;
const libelles = (s: Sys, admin: boolean, modeJoueur = false) => items.itemsSysteme(s, admin, modeJoueur).map((i) => i.libelle);
const fixes = (s: Sys, admin: boolean, modeJoueur = false) => items.itemsFixesSysteme(s, admin, modeJoueur).map((i) => i.libelle);

test('atterrissage : MJ du système avec types → le premier type activé (clé, pas slug)', () => {
  assert.equal(regles.atterrissage(mj, false, false), '/systemes/7/types/lieu');
});
test('atterrissage : joueur avec types → le premier type activé', () => {
  assert.equal(regles.atterrissage(joueur, false, false), '/systemes/7/types/lieu');
});
test('atterrissage : le premier type activé saute un type désactivé en tête', () => {
  const s = sys({ peutEcrire: true, fiches: [], types: [{ type: 'note', active: false }, { type: 'vaisseau', active: true }] });
  assert.equal(regles.atterrissage(s, false, false), '/systemes/7/types/vaisseau');
});
test('atterrissage : sans type activé → Paramètres (MJ du système et MJ d’un univers rattaché), Vos univers (joueur)', () => {
  assert.equal(regles.atterrissage(sansType(mj), false, false), '/systemes/7/parametres');
  assert.equal(regles.atterrissage(sansType(mjUnivers), false, false), '/systemes/7/parametres');
  assert.equal(regles.atterrissage(sansType(joueur), false, false), '/systemes/7/univers');
});
test('atterrissage : MJ d’un univers rattaché sur ?mode=joueur sans type → Vos univers, jamais Paramètres', () => {
  assert.equal(regles.atterrissage(sansType(mjUnivers), false, true), '/systemes/7/univers?mode=joueur');
});
test('atterrissage : membre sans univers rattaché ni type → null (rien à voir) ; admin → Membres', () => {
  const membre = sansType(sys({ peutEcrire: false, fiches: [] }));
  assert.equal(regles.atterrissage(membre, false, false), null);
  assert.equal(regles.atterrissage(membre, true, false), '/systemes/7/membres');
});
test('atterrissage : admin sans rôle (pas de fiches) → Membres, même avec des types activés', () => {
  assert.equal(regles.atterrissage(adminSeul, true, false), '/systemes/7/membres');
});
test('atterrissage : admin qui est aussi MJ ou joueur → le premier type, sinon Paramètres / Vos univers', () => {
  assert.equal(regles.atterrissage(mj, true, false), '/systemes/7/types/lieu');
  assert.equal(regles.atterrissage(sansType(mj), true, false), '/systemes/7/parametres');
  assert.equal(regles.atterrissage(sansType(joueur), true, false), '/systemes/7/univers');
});
test('atterrissage : ?mode=joueur est conservé sur chaque cible', () => {
  assert.equal(regles.atterrissage(mj, false, true), '/systemes/7/types/lieu?mode=joueur');
  assert.equal(regles.atterrissage(sansType(mj), false, true), '/systemes/7/parametres?mode=joueur');
  assert.equal(regles.atterrissage(sansType(joueur), false, true), '/systemes/7/univers?mode=joueur');
  assert.equal(regles.atterrissage(adminSeul, true, true), '/systemes/7/membres?mode=joueur');
});
test('atterrissage : aucune entrée visible (ni rôle ni admin) → null', () => {
  assert.equal(regles.atterrissage(adminSeul, false, false), null);
});
test('atterrissage : un type activé dont la clé demande l’échappement reste une adresse valide', () => {
  const s = sys({ peutEcrire: true, fiches: [], types: [{ type: 'a b/c', active: true }], mots: [mot('a b/c', 'X')] });
  assert.equal(regles.atterrissage(s, false, false), '/systemes/7/types/a%20b%2Fc');
});

test('entrées par rôle : MJ du système → Paramètres puis Accès par API ; MJ d’univers → Paramètres seul ; joueur → rien ; admin seul → Membres seul', () => {
  assert.deepEqual(libelles(mj, false), ['Paramètres', 'Accès par API']);
  assert.deepEqual(libelles(mjUnivers, false), ['Paramètres']);
  assert.deepEqual(libelles(joueur, false), []);
  assert.deepEqual(libelles(adminSeul, true), ['Membres']);
});
test('entrées par rôle : MJ d’un univers sur ?mode=joueur n’a pas Paramètres ; le MJ du système les garde, avec Accès par API', () => {
  assert.deepEqual(libelles(mjUnivers, false, true), []);
  assert.deepEqual(libelles(mj, false, true), ['Paramètres', 'Accès par API']);
  const mjDesDeux = sys({ peutEcrire: true, fiches: [], mesUnivers: [{ id: 1, nom: 'U', role: 'mj' }] });
  assert.deepEqual(libelles(mjDesDeux, false, true), ['Paramètres', 'Accès par API']);
});
test('entrées par rôle : admin aussi MJ → Membres, Paramètres puis Accès par API (ordre de E-15, E-40) ; admin MJ d’univers → sans Accès par API ; admin joueur → Membres seul', () => {
  assert.deepEqual(libelles(mj, true), ['Membres', 'Paramètres', 'Accès par API']);
  assert.deepEqual(libelles(mjUnivers, true), ['Membres', 'Paramètres']);
  assert.deepEqual(libelles(joueur, true), ['Membres']);
});
test('entrées par rôle : ni rôle ni admin → aucune entrée (jamais grisée)', () => {
  assert.deepEqual(libelles(adminSeul, false), []);
});
test('« Vos univers » : pour tout compte ayant un rôle dans un univers rattaché, aussi sur ?mode=joueur ; sinon absente (le MJ du système n’a que « Sons »)', () => {
  assert.deepEqual(fixes(joueur, false), ['Vos univers']);
  assert.deepEqual(fixes(mjUnivers, false, true), ['Vos univers']);
  assert.deepEqual(fixes(mj, false), ['Sons']);
  assert.deepEqual(fixes(adminSeul, true), []);
  const [vu] = items.ITEMS_SYSTEME_FIXES;
  assert.equal(vu.chemin(7), '/systemes/7/univers');
});
test('« Sons » (AD-sons-9) : MJ du système seul — ni joueur, ni MJ d’univers, ni admin seul ; il reste sur ?mode=joueur ; adresse /systemes/:sid/sons', () => {
  assert.deepEqual(fixes(mj, false, true), ['Sons']);
  assert.deepEqual(fixes(mj, true), ['Sons']);
  assert.deepEqual(fixes(mjUnivers, false), ['Vos univers']);
  assert.deepEqual(fixes(joueur, false), ['Vos univers']);
  assert.deepEqual(fixes(adminSeul, true), []);
  assert.deepEqual(fixes(sys({ peutEcrire: false, fiches: [] }), false), []);
  const sons = items.ITEMS_SYSTEME_FIXES.find((i) => i.libelle === 'Sons')!;
  assert.equal(sons.chemin(7), '/systemes/7/sons');
  // A GM of the system who also has a role in an attached universe has both, « Vos univers » first.
  const deux = sys({ peutEcrire: true, fiches: [], mesUnivers: [{ id: 1, nom: 'U', role: 'mj' }] });
  assert.deepEqual(fixes(deux, false), ['Vos univers', 'Sons']);
});
test('rolesDeSysteme : mj-systeme, mj-univers (hors mode joueur), membre, admin', () => {
  assert.deepEqual(items.rolesDeSysteme(mj, false), ['mj-systeme']);
  assert.deepEqual(items.rolesDeSysteme(joueur, true), ['membre', 'rattache', 'admin']);
  assert.deepEqual(items.rolesDeSysteme(mjUnivers, false), ['mj-univers', 'rattache']);
  assert.deepEqual(items.rolesDeSysteme(mjUnivers, false, true), ['membre', 'rattache']);
  assert.deepEqual(items.rolesDeSysteme(adminSeul, false), []);
});
test('entrées : icônes et adresses de Paramètres / Membres, section « Système de jeu »', () => {
  const [m, p] = items.ITEMS_SYSTEME;
  assert.deepEqual([m.libelle, p.libelle], ['Membres', 'Paramètres']);
  assert.equal(p.chemin(7), '/systemes/7/parametres');
  assert.equal(m.chemin(7), '/systemes/7/membres');
  assert.ok(items.ITEMS_SYSTEME.every((i) => i.section === 'Système de jeu' && i.garderMode));
});
test('types de la barre : seulement quand fiches est présent, activés seulement, pluriel du serveur', () => {
  assert.equal(items.itemsTypesSysteme(adminSeul), null);
  const t = items.itemsTypesSysteme(joueur)!;
  assert.deepEqual(t.map((i) => i.libelle), ['Lieux', 'Vaisseaux']);
  assert.deepEqual(t.map((i) => i.chemin(7)), ['/systemes/7/types/lieu', '/systemes/7/types/vaisseau']);
  assert.deepEqual(items.itemsTypesSysteme(sansType(mj)), []);
  assert.ok(t.every((i) => i.garderMode && i.section === 'Éléments'));
});
test('type activé sans mots du serveur : pas d’entrée inventée', () => {
  const s = sys({ peutEcrire: true, fiches: [], types: [{ type: 'lieu', active: true }, { type: 'x', active: true }] });
  assert.deepEqual(items.itemsTypesSysteme(s)!.map((i) => i.libelle), ['Lieux']);
});

test('filtre du registre : une adresse sans écran enregistré est absente, une adresse enregistrée présente', () => {
  const [m, p] = items.ITEMS_SYSTEME;
  const ecrans = [{ chemin: '/systemes/:sid/parametres', composant: () => null }];
  assert.equal(registre.ecranEnregistre(p.chemin(7), ecrans), true);
  assert.equal(registre.ecranEnregistre(m.chemin(7), ecrans), false);
  assert.equal(registre.ecranEnregistre('/systemes/7/types/lieu', ecrans), false);
  assert.equal(registre.ecranEnregistre('/systemes/7/parametres', []), false);
});

test('sidDeLAdresse : seulement /systemes/:sid numérique, partout ailleurs null', () => {
  const f = contexte.sidDeLAdresse;
  assert.equal(f('/systemes/7'), '7');
  assert.equal(f('/systemes/7/parametres'), '7');
  assert.equal(f('/systemes/7/types/lieu'), '7');
  assert.equal(f('/systemes/12/fiches/3'), '12');
  assert.equal(f('/systemes'), null);
  assert.equal(f('/systemes/abc'), null);
  assert.equal(f('/univers/7/systeme'), null);
  assert.equal(f('/'), null);
});

test('fil d’Ariane : Systèmes de jeu › système › page ; le nom du système mène à l’atterrissage', () => {
  const l = cadre.maillons('/systemes/7/membres', undefined, undefined, false, undefined, [], [], false, false, undefined, { nom: 'Zeta', page: 'Membres' });
  assert.deepEqual(l.map((x) => x.libelle), ['Systèmes de jeu', 'Zeta', 'Membres']);
  assert.equal(l[1].vers, '/systemes/7');
  assert.equal(l[0].vers, '/systemes');
});

test('fil d’Ariane : « Accès par API » est une page de la barre d’un système (E-40)', () => {
  const l = cadre.maillons('/systemes/7/acces-api', undefined, undefined, false, undefined, [], [], false, false, undefined, { nom: 'Zeta', page: 'Accès par API' });
  assert.deepEqual(l.map((x) => x.libelle), ['Systèmes de jeu', 'Zeta', 'Accès par API']);
  assert.equal(l[1].vers, '/systemes/7');
});
