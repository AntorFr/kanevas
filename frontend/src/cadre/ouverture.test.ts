// Tests of kanevas-navigation-univers-ouverture-rapide-contrat, written from the exit criterion (AD-ouverture-1 to 3):
// the pure contract of E-44 on a fixed world (GM, GM in Player mode, player, admin member).
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import { createServer } from 'vite';

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const menu = (await vite.ssrLoadModule('../menu.ts')) as typeof import('../menu');
const ouv = (await vite.ssrLoadModule('./ouverture.ts')) as typeof import('./ouverture');
test.after(() => vite.close());

type Entrees = import('../menu').EntreesMenu;
type Entree = Entrees['entrees'][number];
const ICONE = (() => null) as never;
const entree = (cle: string, libelle: string, groupe: Entree['groupe']): Entree => ({ cle, libelle, icone: 'x', phrase: `phrase ${libelle}`, groupe, chemin: '' });
const ENTREES: Entree[] = [
  entree('swn/galaxie', 'Galaxie', 'univers'),
  entree('battlemap/assets', "Bibliothèque d'images", 'fonction'),
  entree('essai/g', 'Autre du système', 'systeme'),
];
const CLIENT: Entrees['client'] = (cle) => ({ 'swn/galaxie': { icone: ICONE }, 'battlemap/assets': { icone: ICONE }, 'essai/g': { icone: ICONE } })[cle as 'essai/g'];
const monde = (o: Partial<Entrees> = {}): Entrees => ({ ref: 'essai', role: 'mj', mode: 'mj', groupes: [], entrees: ENTREES, enregistre: () => true, client: CLIENT, ...o });
const menuDe = (o: Partial<Entrees> = {}) => menu.lignesMenu(monde(o));
const groupes = (o: Partial<Entrees> = {}) => ouv.lignesOuverture(menuDe(o)).map((g) => [g.titre, g.lignes.map((l) => l.libelle)]);
const tout = (o: Partial<Entrees> = {}) => ouv.lignesOuverture(menuDe(o)).flatMap((g) => g.lignes);

test('MJ : Outils puis Fonctions, avec Mes jetons d’API et Mes univers, sans recherche ni thème ni déconnexion', () => {
  assert.deepEqual(groupes(), [
    ['Outils', ['Base de connaissance', 'Cartes', 'Galaxie', 'Autre du système']],
    ['Fonctions', ['Médiathèque', "Bibliothèque d'images", 'Sons', 'Membres', 'Paramètres', 'Accès par API', 'Historique', 'Systèmes de jeu', 'Mes jetons d’API', 'Mes univers']],
  ]);
  const noms = tout().map((l) => l.libelle.toLowerCase());
  for (const interdit of ['rechercher', 'thème', 'se déconnecter', 'changer d’univers']) assert.ok(!noms.some((n) => n.includes(interdit)), interdit);
});

test('lignesOuverture est inclus dans lignesMenu, hors Mes jetons d’API et Mes univers', () => {
  for (const o of [{}, { mode: 'joueur' as const }, { role: 'joueur' as const }, { groupes: ['parents'] }]) {
    const du_menu = new Set([...menuDe(o).gauche, ...menuDe(o).droite].flatMap((b) => b.lignes.map((l) => l.cle)));
    for (const l of tout(o)) if (!['jetons', 'mes-univers'].includes(l.cle)) assert.ok(du_menu.has(l.cle), l.cle);
  }
});

test('joueuse : ni Membres, ni Paramètres, ni Accès par API, ni Historique ; le MJ les a', () => {
  const joueuse = tout({ role: 'joueur' }).map((l) => l.libelle);
  const mj = tout().map((l) => l.libelle);
  for (const k of ['Membres', 'Paramètres', 'Accès par API', 'Historique']) {
    assert.ok(!joueuse.includes(k), k);
    assert.ok(mj.includes(k), k);
  }
});

test('joueuse : un outil que le serveur cache aux joueurs (absent des entrées) n’est pas listé', () => {
  const sansGalaxie = ENTREES.filter((e) => e.cle !== 'swn/galaxie');
  assert.ok(tout().some((l) => l.libelle === 'Galaxie'));
  assert.ok(!tout({ role: 'joueur', entrees: sansGalaxie }).some((l) => l.libelle === 'Galaxie'));
});

test('MJ en Mode Joueur : pas d’Historique, mais Membres, Paramètres, Accès par API', () => {
  const noms = tout({ mode: 'joueur' }).map((l) => l.libelle);
  assert.ok(!noms.includes('Historique'));
  for (const k of ['Membres', 'Paramètres', 'Accès par API']) assert.ok(noms.includes(k), k);
});

test('membre administrateur : Administration listée ; sans le groupe, non', () => {
  assert.ok(tout({ groupes: ['parents'] }).some((l) => l.libelle === 'Administration'));
  assert.ok(!tout({ groupes: [] }).some((l) => l.libelle === 'Administration'));
});

test('aucune ligne sans adresse, et aucune ligne en double', () => {
  for (const o of [{}, { role: 'joueur' as const }, { groupes: ['parents'] }]) {
    const l = tout(o);
    for (const x of l) assert.match(x.chemin(7), /^\//, x.libelle);
    assert.equal(new Set(l.map((x) => `${x.bloc}/${x.cle}`)).size, l.length);
  }
});

test('un menu vide (hors univers, sans rôle) ne rend aucun groupe', () => {
  assert.deepEqual(ouv.lignesOuverture({ gauche: [], droite: [] }), []);
});

test('filtrer : « para » trouve Paramètres, « ARTES » Cartes, accents et casse ignorés', () => {
  const l = tout();
  assert.deepEqual(ouv.filtrer(l, 'para').map((x) => x.libelle), ['Paramètres']);
  assert.deepEqual(ouv.filtrer(l, 'ARTES').map((x) => x.libelle), ['Cartes']);
  assert.deepEqual(ouv.filtrer(l, 'mediatheque').map((x) => x.libelle), ['Médiathèque']);
  assert.deepEqual(ouv.filtrer(l, 'MÉDIA').map((x) => x.libelle), ['Médiathèque']);
  assert.deepEqual(ouv.filtrer(l, 'zzzz'), []);
});

test('filtrer : la saisie est une sous-chaîne du nom, pas de la phrase', () => {
  // « Vue d’ensemble » is in the sentence of « Base de connaissance », not in its name.
  assert.deepEqual(ouv.filtrer(tout(), 'ensemble'), []);
  assert.deepEqual(ouv.filtrer(tout(), 'phrase'), []);
});

test('filtrer : saisie vide → toutes les lignes', () => {
  const l = tout();
  assert.equal(ouv.filtrer(l, '').length, l.length);
});

// ---- chercherFiches
const fiches = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, titre: `F${i + 1}` }));
const lireDe = (n: number) => {
  const appels: { chemin: string; signal?: AbortSignal }[] = [];
  const lireFn = (async (chemin: string, signal?: AbortSignal) => { appels.push({ chemin, signal }); return { fiches: fiches(n) }; }) as never;
  return { appels, lireFn };
};

test('chercherFiches : appelle …/fiches?q=, sans mode hors Mode Joueur', async () => {
  const { appels, lireFn } = lireDe(3);
  const r = await ouv.chercherFiches(12, 'an', { lireFn });
  assert.equal(appels[0].chemin, '/api/univers/12/fiches?q=an');
  assert.equal(r.length, 3);
});

test('chercherFiches : &mode=joueur pour un MJ en Mode Joueur', async () => {
  const { appels, lireFn } = lireDe(1);
  await ouv.chercherFiches('essai', 'an', { joueur: true, lireFn });
  assert.equal(appels[0].chemin, '/api/univers/essai/fiches?q=an&mode=joueur');
});

test('chercherFiches : la saisie est encodée', async () => {
  const { appels, lireFn } = lireDe(0);
  await ouv.chercherFiches(1, 'a&b=c d/é', { lireFn });
  assert.equal(appels[0].chemin, '/api/univers/1/fiches?q=a%26b%3Dc%20d%2F%C3%A9');
});

test('chercherFiches : au plus 8 fiches — 8 → 8, 9 → 8, 0 → 0, 8 premières gardées', async () => {
  for (const [n, attendu] of [[0, 0], [7, 7], [8, 8], [9, 8], [25, 8]]) {
    const r = await ouv.chercherFiches(1, 'x', { lireFn: lireDe(n).lireFn });
    assert.equal(r.length, attendu, `${n}`);
  }
  const r = await ouv.chercherFiches(1, 'x', { lireFn: lireDe(25).lireFn });
  assert.deepEqual(r.map((f) => f.id), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('chercherFiches : le signal est transmis à lire, et l’erreur de lire remonte', async () => {
  const c = new AbortController();
  const { appels, lireFn } = lireDe(1);
  await ouv.chercherFiches(1, 'x', { signal: c.signal, lireFn });
  assert.equal(appels[0].signal, c.signal);
  await assert.rejects(ouv.chercherFiches(1, 'x', { lireFn: (async () => { throw new Error('panne'); }) as never }), /panne/);
});

// ---- rechercheDifferee
const attendre = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
const differee = () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const appels: { saisie: string; signal: AbortSignal; fin: (v: string) => void; echec: (e: unknown) => void }[] = [];
  const resultats: [string, string][] = [];
  const erreurs: [string, unknown][] = [];
  const r = ouv.rechercheDifferee<string>(
    (saisie, signal) => new Promise<string>((fin, echec) => appels.push({ saisie, signal, fin, echec })),
    { delai: 150, surResultat: (s, v) => resultats.push([s, v]), surErreur: (s, e) => erreurs.push([s, e]) },
  );
  return { r, appels, resultats, erreurs };
};

test('rechercheDifferee : deux frappes à moins de 150 ms → une seule demande, avec la dernière saisie', () => {
  const { r, appels } = differee();
  r.saisir('a');
  mock.timers.tick(100);
  r.saisir('an');
  mock.timers.tick(149);
  assert.equal(appels.length, 0);
  mock.timers.tick(1);
  assert.equal(appels.length, 1);
  assert.equal(appels[0].saisie, 'an');
  r.fermer();
  mock.timers.reset();
});

test('rechercheDifferee : une frappe isolée est demandée à 150 ms, pas avant', () => {
  const { r, appels } = differee();
  r.saisir('a');
  mock.timers.tick(149);
  assert.equal(appels.length, 0);
  mock.timers.tick(1);
  assert.equal(appels.length, 1);
  r.fermer();
  mock.timers.reset();
});

test('rechercheDifferee : la frappe suivante abandonne la requête en vol', () => {
  const { r, appels } = differee();
  r.saisir('a');
  mock.timers.tick(150);
  assert.equal(appels[0].signal.aborted, false);
  r.saisir('an');
  assert.equal(appels[0].signal.aborted, true);
  mock.timers.tick(150);
  assert.equal(appels.length, 2);
  assert.equal(appels[1].signal.aborted, false);
  r.fermer();
  mock.timers.reset();
});

test('rechercheDifferee : la réponse de « a » arrivée après celle de « an » est jetée', async () => {
  const { r, appels, resultats } = differee();
  r.saisir('a');
  mock.timers.tick(150);
  r.saisir('an');
  mock.timers.tick(150);
  appels[1].fin('réponse an');
  await attendre();
  appels[0].fin('réponse a');
  await attendre();
  assert.deepEqual(resultats, [['an', 'réponse an']]);
  mock.timers.reset();
});

test('rechercheDifferee : la réponse de « a » arrivée avant la frappe de « an », sans abandon intermédiaire, est livrée', async () => {
  const { r, appels, resultats } = differee();
  r.saisir('a');
  mock.timers.tick(150);
  appels[0].fin('réponse a');
  await attendre();
  assert.deepEqual(resultats, [['a', 'réponse a']]);
  r.fermer();
  mock.timers.reset();
});

test('rechercheDifferee : une erreur d’une requête abandonnée n’est pas rapportée ; celle de la dernière l’est', async () => {
  const { r, appels, erreurs } = differee();
  r.saisir('a');
  mock.timers.tick(150);
  r.saisir('an');
  mock.timers.tick(150);
  appels[0].echec(new DOMException('Aborted', 'AbortError'));
  await attendre();
  assert.deepEqual(erreurs, []);
  appels[1].echec(new Error('panne'));
  await attendre();
  assert.equal(erreurs.length, 1);
  assert.equal(erreurs[0][0], 'an');
  mock.timers.reset();
});

test('rechercheDifferee : fermer() annule la demande en attente, abandonne celle en vol et jette sa réponse', async () => {
  const a = differee();
  a.r.saisir('a');
  a.r.fermer();
  mock.timers.tick(1000);
  assert.equal(a.appels.length, 0);
  mock.timers.reset();

  const b = differee();
  b.r.saisir('a');
  mock.timers.tick(150);
  b.r.fermer();
  assert.equal(b.appels[0].signal.aborted, true);
  b.appels[0].fin('tard');
  await attendre();
  assert.deepEqual(b.resultats, []);
  mock.timers.reset();
});

test('rechercheDifferee : après fermer(), une nouvelle saisie repart normalement', () => {
  const { r, appels } = differee();
  r.saisir('a');
  r.fermer();
  r.saisir('b');
  mock.timers.tick(150);
  assert.equal(appels.length, 1);
  assert.equal(appels[0].saisie, 'b');
  r.fermer();
  mock.timers.reset();
});

// ---- ouvrirDocuments
test('ouvrirDocuments : une ligne ouvre son lien ; ?mode=joueur seulement si la ligne le garde', () => {
  const l = tout();
  const de = (libelle: string) => l.find((x) => x.libelle === libelle)!;
  assert.equal(ouv.ouvrirDocuments({ nature: 'ligne', ligne: de('Cartes') }, { universId: 7 }), '/univers/7/cartes');
  assert.equal(ouv.ouvrirDocuments({ nature: 'ligne', ligne: de('Galaxie') }, { universId: 'essai' }), '/univers/essai/outils/swn/galaxie');
  assert.equal(ouv.ouvrirDocuments({ nature: 'ligne', ligne: de('Galaxie') }, { universId: 'essai', joueur: true }), '/univers/essai/outils/swn/galaxie?mode=joueur');
  // Lines the menu does not give the mode to stay without it.
  assert.equal(ouv.ouvrirDocuments({ nature: 'ligne', ligne: de('Paramètres') }, { universId: 7, joueur: true }), '/univers/7/parametres');
  assert.equal(ouv.ouvrirDocuments({ nature: 'ligne', ligne: de('Mes univers') }, { universId: 7, joueur: true }), '/');
  assert.equal(ouv.ouvrirDocuments({ nature: 'ligne', ligne: de('Mes jetons d’API') }, { universId: 7 }), '/compte/jetons');
});

test('ouvrirDocuments : une fiche, en MJ et en Mode Joueur', () => {
  assert.equal(ouv.ouvrirDocuments({ nature: 'fiche', id: 42 }, { universId: 7 }), '/univers/7/fiche/42');
  assert.equal(ouv.ouvrirDocuments({ nature: 'fiche', id: 42 }, { universId: 7, joueur: true }), '/univers/7/fiche/42?mode=joueur');
});

test('ouvrirDocuments : la recherche complète, saisie encodée, en MJ et en Mode Joueur', () => {
  assert.equal(ouv.ouvrirDocuments({ nature: 'recherche', saisie: 'an' }, { universId: 7 }), '/univers/7/recherche?q=an');
  assert.equal(ouv.ouvrirDocuments({ nature: 'recherche', saisie: 'an' }, { universId: 7, joueur: true }), '/univers/7/recherche?q=an&mode=joueur');
  assert.equal(ouv.ouvrirDocuments({ nature: 'recherche', saisie: 'a&b é' }, { universId: 'essai', joueur: true }), '/univers/essai/recherche?q=a%26b%20%C3%A9&mode=joueur');
});
