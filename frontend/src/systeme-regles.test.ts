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
const lecteur = sys({ peutEcrire: false, fiches: [] });
const adminSeul = sys({ peutEcrire: false });
const sansType = (s: Sys) => ({ ...s, types: s.types.map((t) => ({ ...t, active: false })) }) as Sys;
const libelles = (s: Sys, admin: boolean) => items.itemsSysteme(s, admin).map((i) => i.libelle);

test('atterrissage : MJ du système avec types → le premier type activé (clé, pas slug)', () => {
  assert.equal(regles.atterrissage(mj, false, false), '/systemes/7/types/lieu');
});
test('atterrissage : lecteur avec types → le premier type activé', () => {
  assert.equal(regles.atterrissage(lecteur, false, false), '/systemes/7/types/lieu');
});
test('atterrissage : le premier type activé saute un type désactivé en tête', () => {
  const s = sys({ peutEcrire: true, fiches: [], types: [{ type: 'note', active: false }, { type: 'vaisseau', active: true }] });
  assert.equal(regles.atterrissage(s, false, false), '/systemes/7/types/vaisseau');
});
test('atterrissage : sans type activé → Paramètres (MJ et lecteur)', () => {
  assert.equal(regles.atterrissage(sansType(mj), false, false), '/systemes/7/parametres');
  assert.equal(regles.atterrissage(sansType(lecteur), false, false), '/systemes/7/parametres');
});
test('atterrissage : admin sans rôle (pas de fiches) → Membres, même avec des types activés', () => {
  assert.equal(regles.atterrissage(adminSeul, true, false), '/systemes/7/membres');
});
test('atterrissage : admin qui est aussi MJ ou lecteur → le premier type', () => {
  assert.equal(regles.atterrissage(mj, true, false), '/systemes/7/types/lieu');
  assert.equal(regles.atterrissage(sansType(lecteur), true, false), '/systemes/7/parametres');
});
test('atterrissage : ?mode=joueur est conservé sur chaque cible', () => {
  assert.equal(regles.atterrissage(mj, false, true), '/systemes/7/types/lieu?mode=joueur');
  assert.equal(regles.atterrissage(sansType(lecteur), false, true), '/systemes/7/parametres?mode=joueur');
  assert.equal(regles.atterrissage(adminSeul, true, true), '/systemes/7/membres?mode=joueur');
});
test('atterrissage : aucune entrée visible (ni rôle ni admin) → null', () => {
  assert.equal(regles.atterrissage(adminSeul, false, false), null);
});
test('atterrissage : un type activé dont la clé demande l’échappement reste une adresse valide', () => {
  const s = sys({ peutEcrire: true, fiches: [], types: [{ type: 'a b/c', active: true }], mots: [mot('a b/c', 'X')] });
  assert.equal(regles.atterrissage(s, false, false), '/systemes/7/types/a%20b%2Fc');
});

test('entrées par rôle : MJ → Paramètres, pas Membres ; lecteur → idem ; admin seul → Membres seul', () => {
  assert.deepEqual(libelles(mj, false), ['Paramètres']);
  assert.deepEqual(libelles(lecteur, false), ['Paramètres']);
  assert.deepEqual(libelles(adminSeul, true), ['Membres']);
});
test('entrées par rôle : admin aussi MJ ou lecteur → Paramètres et Membres', () => {
  assert.deepEqual(libelles(mj, true), ['Paramètres', 'Membres']);
  assert.deepEqual(libelles(lecteur, true), ['Paramètres', 'Membres']);
});
test('entrées par rôle : ni rôle ni admin → aucune entrée (jamais grisée)', () => {
  assert.deepEqual(libelles(adminSeul, false), []);
});
test('rolesDeSysteme : le MJ n’est pas compté lecteur en plus', () => {
  assert.deepEqual(items.rolesDeSysteme(mj, false), ['mj-systeme']);
  assert.deepEqual(items.rolesDeSysteme(lecteur, true), ['lecteur', 'admin']);
  assert.deepEqual(items.rolesDeSysteme(adminSeul, false), []);
});
test('entrées : icônes et adresses de Paramètres / Membres, section « Système de jeu »', () => {
  const [p, m] = items.ITEMS_SYSTEME;
  assert.equal(p.chemin(7), '/systemes/7/parametres');
  assert.equal(m.chemin(7), '/systemes/7/membres');
  assert.ok(items.ITEMS_SYSTEME.every((i) => i.section === 'Système de jeu' && i.garderMode));
});
test('types de la barre : seulement quand fiches est présent, activés seulement, pluriel du serveur', () => {
  assert.equal(items.itemsTypesSysteme(adminSeul), null);
  const t = items.itemsTypesSysteme(lecteur)!;
  assert.deepEqual(t.map((i) => i.libelle), ['Lieux', 'Vaisseaux']);
  assert.deepEqual(t.map((i) => i.chemin(7)), ['/systemes/7/types/lieu', '/systemes/7/types/vaisseau']);
  assert.deepEqual(items.itemsTypesSysteme(sansType(mj)), []);
  assert.ok(t.every((i) => i.garderMode && i.section === 'Lore'));
});
test('type activé sans mots du serveur : pas d’entrée inventée', () => {
  const s = sys({ peutEcrire: true, fiches: [], types: [{ type: 'lieu', active: true }, { type: 'x', active: true }] });
  assert.deepEqual(items.itemsTypesSysteme(s)!.map((i) => i.libelle), ['Lieux']);
});

test('filtre du registre : une adresse sans écran enregistré est absente, une adresse enregistrée présente', () => {
  const [p, m] = items.ITEMS_SYSTEME;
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
