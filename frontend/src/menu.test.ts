import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { createServer } from 'vite';

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const menu = (await vite.ssrLoadModule('./menu.ts')) as typeof import('./menu');
const reg = (await vite.ssrLoadModule('./registre.ts')) as typeof import('./registre');
test.after(() => vite.close());

type Entrees = import('./menu').EntreesMenu;
type Entree = Entrees['entrees'][number];

const ICONE = (() => null) as never;
const entree = (cle: string, libelle: string, groupe: Entree['groupe']): Entree => ({ cle, libelle, icone: 'x', phrase: `phrase ${libelle}`, groupe, chemin: '' });
const ENTREES: Entree[] = [
  entree('swn/galaxie', 'Galaxie', 'univers'),
  entree('swn/vaisseaux', 'Concepteur de vaisseaux', 'univers'),
  entree('battlemap/assets', "Bibliothèque d'images", 'fonction'),
  entree('battlemap/cartes', 'Cartes de bataille', 'univers'),
  entree('inconnu/outil', 'Inconnu', 'univers'),
  entree('essai/g', 'Autre du système', 'systeme'),
];
const CLIENT: Entrees['client'] = (cle) =>
  ({ 'swn/galaxie': { icone: ICONE, ligne: 'cartes' }, 'swn/vaisseaux': { icone: ICONE }, 'battlemap/assets': { icone: ICONE }, 'battlemap/cartes': { icone: ICONE, ligne: 'cartes' }, 'essai/g': { icone: ICONE } })[cle as 'essai/g'];
const tous = () => true;
const base = (o: Partial<Entrees>): Entrees => ({ ref: 'essai', role: 'mj', mode: 'mj', groupes: [], entrees: ENTREES, enregistre: tous, client: CLIENT, ...o });
const libelles = (o: Partial<Entrees>) => {
  const m = menu.lignesMenu(base(o));
  return { gauche: m.gauche.map((b) => [b.titre, b.lignes.map((l) => l.libelle)]), droite: m.droite.map((b) => [b.titre, b.lignes.map((l) => l.libelle)]) };
};
const plat = (o: Partial<Entrees>) => { const m = menu.lignesMenu(base(o)); return [...m.gauche, ...m.droite].flatMap((b) => b.lignes); };

test('MJ : blocs et ordre, gauche puis droite, outils du serveur dans l’ordre du serveur', () => {
  assert.deepEqual(libelles({}), {
    gauche: [['Outils de l’univers', ['Base de connaissance', 'Cartes', 'Concepteur de vaisseaux']], ['Autres outils du système', ['Autre du système']]],
    droite: [
      ['Pour l’univers', ['Médiathèque', "Bibliothèque d'images", 'Sons', 'Membres', 'Paramètres', 'Accès par API', 'Historique']],
      ['Systèmes', ['Systèmes de jeu']],
    ],
  });
});

test('joueur : ni Membres, ni Paramètres, ni Accès par API, ni Historique', () => {
  const l = libelles({ role: 'joueur' });
  assert.deepEqual(l.droite[0], ['Pour l’univers', ['Médiathèque', "Bibliothèque d'images", 'Sons']]);
  const tout = plat({ role: 'joueur' }).map((x) => x.libelle);
  for (const k of ['Membres', 'Paramètres', 'Accès par API', 'Historique']) assert.ok(!tout.includes(k), k);
});

test('MJ en Mode Joueur : pas d’Historique, garde Membres, Paramètres, Accès par API', () => {
  const tout = plat({ mode: 'joueur' }).map((x) => x.libelle);
  assert.ok(!tout.includes('Historique'));
  for (const k of ['Membres', 'Paramètres', 'Accès par API']) assert.ok(tout.includes(k), k);
});

test('administrateur membre : « Pour l’instance » avec Systèmes de jeu, Administration, Bibliothèque agentique ; sans le groupe, « Systèmes »', () => {
  const m = libelles({ groupes: ['parents'] });
  assert.deepEqual(m.droite[1], ['Pour l’instance', ['Systèmes de jeu', 'Administration', 'Bibliothèque agentique']]);
  assert.deepEqual(libelles({ groupes: ['autre'] }).droite[1], ['Systèmes', ['Systèmes de jeu']]);
  assert.deepEqual(libelles({ role: 'joueur', groupes: ['parents'] }).droite[1], ['Pour l’instance', ['Systèmes de jeu', 'Administration', 'Bibliothèque agentique']]);
});

test('une entrée inconnue du client, ou dont le client déclare `ligne`, est absente', () => {
  const tout = plat({}).map((x) => x.libelle);
  for (const k of ['Inconnu', 'Galaxie', 'Cartes de bataille']) assert.ok(!tout.includes(k), k);
  assert.equal(tout.filter((x) => x === 'Cartes').length, 1);
});

test('une ligne sans écran enregistré est absente, avec son bloc vide', () => {
  const sans = (motif: RegExp) => (u: string) => !motif.test(u);
  const tout = plat({ enregistre: sans(/\/mediatheque$|\/outils\/battlemap/) }).map((x) => x.libelle);
  assert.ok(!tout.includes('Médiathèque') && !tout.includes("Bibliothèque d'images"));
  const m = menu.lignesMenu(base({ enregistre: sans(/^\/systemes$|^\/administration(\/bibliotheque)?$/), groupes: ['parents'] }));
  assert.ok(!m.droite.some((b) => b.bloc === 'instance'));
  assert.deepEqual(menu.lignesMenu(base({ enregistre: () => false })), { gauche: [], droite: [] });
});

test('sans rôle (administrateur hors de l’univers) : aucun bloc', () => {
  assert.deepEqual(menu.lignesMenu(base({ role: undefined })), { gauche: [], droite: [] });
});

test('phrases à gauche seulement ; adresses des outils sous la référence', () => {
  const m = menu.lignesMenu(base({}));
  assert.ok(m.gauche.flatMap((b) => b.lignes).every((l) => l.phrase !== undefined && l.phrase !== ''));
  assert.ok(m.droite.flatMap((b) => b.lignes).every((l) => l.phrase === undefined));
  const v = plat({}).find((l) => l.libelle === 'Concepteur de vaisseaux')!;
  assert.equal(v.chemin('essai'), '/univers/essai/outils/swn/vaisseaux');
  assert.equal(v.phrase, 'phrase Concepteur de vaisseaux');
  assert.equal(v.garderMode, true);
});

test('entrées vides (chargement) : les lignes fixes seules, rien ne plante', () => {
  const l = libelles({ entrees: [] });
  assert.deepEqual(l.gauche, [['Outils de l’univers', ['Base de connaissance', 'Cartes']]]);
});

test('lignesArbre : Vue d’ensemble, Comptes-rendus puis les types réglables, section Lore', () => {
  const t = (slug: string, pluriel: string, reglable = true) => ({ type: slug, slug, singulier: slug, pluriel, nouveau: '', aucun: '', icone: 'ship', reglable, active: true, origine: 'univers' as const, forcage: null });
  const l = menu.lignesArbre([t('lieux', 'Lieux'), t('cr', 'CR', false)]);
  assert.deepEqual(l.map((x) => x.libelle), ['Vue d’ensemble', 'Comptes-rendus', 'Lieux']);
  assert.deepEqual(l.map((x) => x.chemin(3)), ['/univers/3', '/univers/3/comptes-rendus', '/univers/3/fiches/lieux']);
  assert.deepEqual(menu.lignesArbre([]).length, 2);
});

// --- Rien de la barre latérale ne se perd : fixture lue sur origin/main ---
type Avant = { libelle: string; adresse: string | null; origine: string };
const AVANT = JSON.parse(readFileSync(new URL('./cadre/lignes-avant.json', import.meta.url), 'utf8')) as Record<string, Avant[] | string>;
const sansRequete = (a: string) => a.split('?')[0]!;
const REF = 'essai';
const ROLES: Record<string, Partial<Entrees>> = {
  mj: {},
  joueur: { role: 'joueur' },
  'mj-mode-joueur': { mode: 'joueur' },
  'administrateur-membre': { groupes: ['parents'] },
};
// The world of AD-menu-7: Galaxie and the ship designer, the battle map on (tools as the server lists them).
const MONDE: Entree[] = [ENTREES[0]!, ENTREES[1]!, ENTREES[2]!];
const TYPES = [['personnages', 'Personnages'], ['lieux', 'Lieux'], ['aventures', 'Aventures']].map(([slug, pluriel]) => ({
  type: slug!, slug: slug!, singulier: slug!, pluriel: pluriel!, nouveau: '', aucun: '', icone: 'ship', reglable: true, active: true, origine: 'univers' as const, forcage: null,
}));

for (const [nom, o] of Object.entries(ROLES)) {
  test(`aucune ligne de la barre d’avant ne se perd : ${nom}`, () => {
    const entrees = { ...o, entrees: MONDE, enregistre: reg.ecranEnregistre };
    const m = menu.lignesMenu(base(entrees));
    const adresses = new Map<string, string | undefined>();
    for (const l of [...Object.values(m.gauche), ...Object.values(m.droite)].flatMap((b) => b.lignes)) adresses.set(l.chemin(REF), undefined);
    for (const l of [...menu.lignesArbre(TYPES), ...menu.LIGNES_UNIVERS.filter((x) => x.bloc === 'barre'), ...menu.LIGNES_COMPTE, ...menu.LIGNES_HORS_UNIVERS]) adresses.set(l.chemin(REF), undefined);
    const lignes = AVANT[nom] as Avant[];
    assert.ok(lignes.length > 0);
    for (const a of lignes) {
      if (a.origine === 'selecteur' && a.adresse === '/univers/:ref') continue; // the universe's own entry: the button of the bar
      if (a.adresse === null) continue; // sign-out has no address
      const adresse = sansRequete(a.adresse.replace(':ref', REF));
      assert.ok(adresses.has(adresse), `${nom} : « ${a.libelle} » (${a.adresse}) absente`);
    }
  });
}

test('aucune ligne de la barre d’avant ne se perd : administrateur sans rôle (lignes hors univers)', () => {
  const adresses = new Set(menu.LIGNES_HORS_UNIVERS.concat(menu.LIGNES_COMPTE).map((l) => l.chemin(0)));
  for (const a of AVANT['administrateur-sans-role'] as Avant[]) if (a.adresse !== null) assert.ok(adresses.has(a.adresse), `« ${a.libelle} » (${a.adresse})`);
});

test('?mode=joueur de la fixture : les lignes d’outil qui le portaient le gardent (garderMode)', () => {
  const m = menu.lignesMenu(base({ mode: 'joueur', entrees: MONDE }));
  const gardent = new Set(
    [...m.gauche, ...m.droite].flatMap((b) => b.lignes).concat(menu.LIGNES_UNIVERS.filter((l) => l.bloc === 'barre')).filter((l) => l.garderMode).map((l) => l.chemin(REF)),
  );
  for (const a of AVANT['mj-mode-joueur'] as Avant[]) {
    if (a.adresse === null) continue;
    assert.equal(a.adresse.includes('?mode=joueur'), gardent.has(sansRequete(a.adresse.replace(':ref', REF))) && a.origine === 'barre-laterale', a.libelle);
  }
});
