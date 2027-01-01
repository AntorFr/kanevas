// ecrans: vue-ensemble
// sujet: cadre
// Black-box tests of the universe menu E-42 and the documents frame (feature kanevas-navigation-univers-menu),
// written from docs/parcours.md (B-157…B-162, B-165, B-170…B-172, P-43, P-48) and docs/ecrans.md (E-42), not from the code.
//
// TEST PLAN
//   B-157 / P-43 nominal : Antor (GM) on a sheet opens the menu from the universe's name, picks « Cartes », reaches the gallery without tree;
//                          the line of the screen is current; no sidebar (« Barre latérale ») in a universe
//   B-158 / B-159 roles  : GM, player, GM in Player mode, instance admin member: the lines of each (absent, never greyed); « Systèmes » vs « Pour l'instance »
//   B-160                : the menu lists no sheet, even one just read
//   P-48 failure paths   : Léa opens « Membres » by address: « Page introuvable. », menu still there without « Membres »; admin without role and
//                          Teo (no role): outside frame, « Page introuvable. », no menu, account at the top right; « Mes univers » has no universe menu
//   E-42 states          : universes failing to load: « Impossible de charger vos univers. » + « Réessayer », rest works; tool entries failing: fixed lines, no message
//   E-42 behaviour       : Escape and a choice close the menu, focus back on the universe button; the menu is identical on two screens
//   B-171                : the assistant's button is the last control of the bar, on a sheet and on the gallery
//   B-172                : at 390 px the menu is one column over the whole screen, the tree is a drawer
//   B-165 / B-161        : the table display (E-30) has no bar and no menu
//   B-174                : `#pied-cadre` has no height when empty, shows a mounted content at the foot
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import {
  type Any,
  ajouterMembre,
  allerMembres,
  attendre,
  attendreTransitions,
  connecte,
  creerFiche,
  creerUnivers,
  launch,
  ouvrirMenuUnivers,
  skipBrowser,
  startServer,
} from './harnais.test.js';

const opts = { skip: skipBrowser };
const CAPTURES = join(tmpdir(), 'captures-menu-univers-besoin');
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
let teo: Any;
let admin: Any;
let adminSansRole: Any;
const FICHE = '/univers/1/fiche/1';
// a screen every member reads (the sheet of a character is the GM's until he shares it)
const VUE = '/univers/1';

before(async () => {
  if (skipBrowser) return;
  mkdirSync(CAPTURES, { recursive: true });
  srv = await startServer();
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  teo = (await connecte(browser, srv.base, 'Teo')).page;
  admin = (await connecte(browser, srv.base, 'Admin')).page;
  adminSansRole = admin;
  await creerUnivers(antor, 'Lame d’Ébène');
  await allerMembres(antor);
  await ajouterMembre(antor, 'lea', 'Joueur');
  await creerFiche(antor, 'personnage', 'Maître Aldric');
});

after(async () => {
  if (skipBrowser) return;
  await browser?.close();
  srv?.stop();
});

const sur = async (p: Any, url: string) => {
  await p.goto(url);
  await attendre(p);
};
/** The text lines of the open menu, one entry per visible line (names and titles; sentences included). */
const lignes = async (menu: Any): Promise<string[]> => (await menu.innerText()).split('\n').map((l: string) => l.trim()).filter(Boolean);
const arbre = (p: Any) => p.getByRole('complementary', { name: 'Arbre', exact: true });
const boutonUnivers = (p: Any) => p.locator('.bouton-univers');
const DEMANDE = 'Demander à Kanevas';

// ---------------------------------------------------------------------------------------------------------------------------------
test('P-43 : Antor ouvre le menu depuis une fiche, choisit « Cartes » et arrive sur la galerie sans arbre ni barre latérale', opts, async () => {
  await sur(antor, FICHE);
  assert.equal(await antor.getByRole('complementary', { name: 'Barre latérale' }).count(), 0, 'plus de barre latérale dans l’univers');
  await arbre(antor).waitFor({ state: 'visible' });
  const menu = await ouvrirMenuUnivers(antor);
  const base = menu.getByRole('link', { name: /^Base de connaissance/ });
  assert.equal(await base.getAttribute('aria-current'), 'page', 'sur une fiche, « Base de connaissance » est la ligne courante');
  await antor.screenshot({ path: join(CAPTURES, 'menu-mj-1280.png') });
  await menu.getByRole('link', { name: /^Cartes/ }).click();
  await attendre(antor);
  await antor.waitForURL(/\/univers\/[^/]+\/cartes$/);
  assert.equal(await antor.getByRole('heading', { name: 'Cartes', level: 1 }).isVisible(), true);
  assert.equal(await arbre(antor).count(), 0, 'la galerie des cartes n’a pas d’arbre');
  assert.equal(await antor.getByRole('dialog', { name: /^Menu de l.univers$/ }).isVisible(), false, 'choisir une ligne ferme le menu');
  assert.equal(await antor.getByRole('complementary', { name: 'Barre latérale' }).count(), 0);
  const menu2 = await ouvrirMenuUnivers(antor);
  assert.equal(await menu2.getByRole('link', { name: /^Cartes/ }).getAttribute('aria-current'), 'page');
  await antor.screenshot({ path: join(CAPTURES, 'galerie-cartes.png') });
});

test('B-158/B-159 : le MJ a toutes les lignes de son rôle, rien de grisé, pas d’« Administration »', opts, async () => {
  await sur(antor, FICHE);
  const l = await lignes(await ouvrirMenuUnivers(antor));
  for (const attendu of ['Base de connaissance', 'Cartes', 'Médiathèque', 'Sons', 'Membres', 'Paramètres', 'Accès par API', 'Historique',
    'Changer d’univers', 'Systèmes de jeu', 'Sonothèque', 'Mon compte', 'Mes jetons d’API', 'Se déconnecter', 'Thème', 'Clair', 'Sombre', 'Système']) {
    assert.ok(l.includes(attendu), `ligne « ${attendu} » dans ${JSON.stringify(l)}`);
  }
  assert.ok(!l.includes('Administration'), 'un MJ non administrateur ne voit pas « Administration »');
  // Antor is a GM: « Sonothèque » (kanevas-sons) joins « Systèmes de jeu », so the block is « Pour l’instance ».
  assert.ok(l.includes('Pour l’instance') && !l.includes('Systèmes'), 'deux lignes d’instance : le bloc s’intitule « Pour l’instance »');
  assert.equal(await antor.getByRole('dialog', { name: /^Menu de l.univers$/ }).locator('[disabled], [aria-disabled="true"]').count(), 0, 'aucune ligne grisée');
});

test('B-159 : Léa (joueuse) n’a ni « Membres », ni « Paramètres », ni « Accès par API », ni « Historique », ni la bascule de mode', opts, async () => {
  await sur(lea, VUE);
  const l = await lignes(await ouvrirMenuUnivers(lea));
  for (const attendu of ['Base de connaissance', 'Cartes', 'Médiathèque', 'Changer d’univers', 'Systèmes de jeu', 'Mon compte', 'Mes jetons d’API', 'Se déconnecter']) {
    assert.ok(l.includes(attendu), `ligne « ${attendu} » dans ${JSON.stringify(l)}`);
  }
  for (const absent of ['Membres', 'Paramètres', 'Accès par API', 'Historique', 'Administration']) {
    assert.ok(!l.includes(absent), `« ${absent} » absent du menu de Léa`);
  }
  await lea.keyboard.press('Escape');
  assert.equal(await lea.getByRole('radiogroup', { name: 'Mode d’affichage' }).count(), 0, 'la joueuse n’a pas la bascule MJ / Joueur');
  await lea.screenshot({ path: join(CAPTURES, 'menu-joueuse-1280.png') });
});

test('E-42 : le MJ en Mode Joueur perd « Historique », garde « Membres », « Paramètres », « Accès par API »; les lignes de fonctions n’ont pas le mode', opts, async () => {
  await sur(antor, FICHE);
  await antor.getByRole('radio', { name: 'Mode Joueur' }).click();
  await antor.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
  const menu = await ouvrirMenuUnivers(antor);
  const l = await lignes(menu);
  assert.ok(!l.includes('Historique'), '« Historique » est hors Mode Joueur');
  for (const garde of ['Membres', 'Paramètres', 'Accès par API', 'Cartes', 'Base de connaissance']) assert.ok(l.includes(garde), `« ${garde} » reste`);
  assert.doesNotMatch((await menu.getByRole('link', { name: /^Membres/ }).getAttribute('href')) ?? '', /mode=joueur/, 'les lignes de fonctions ne portent pas le mode');
  await antor.keyboard.press('Escape');
  await antor.getByRole('radio', { name: 'Mode MJ' }).click();
  await antor.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor({ state: 'detached' });
  assert.ok((await lignes(await ouvrirMenuUnivers(antor))).includes('Historique'), 'revenu en Mode MJ, « Historique » est de retour');
  await antor.keyboard.press('Escape');
});

test('B-159 : l’administrateur membre de l’univers voit « Administration » sous « Pour l’instance »; l’administrateur sans rôle n’a aucun menu', opts, async () => {
  // before the membership: no role in the universe → outside frame, no menu (P-48 failure path)
  await sur(adminSansRole, FICHE);
  await adminSansRole.getByText('Page introuvable.').waitFor();
  assert.equal(await boutonUnivers(adminSansRole).count(), 0, 'administrateur sans rôle : pas de bouton d’univers');
  assert.equal(await adminSansRole.getByRole('dialog', { name: /^Menu de l.univers$/ }).count(), 0);
  assert.equal(await arbre(adminSansRole).count(), 0);
  await adminSansRole.screenshot({ path: join(CAPTURES, 'admin-sans-role.png') });
  await sur(antor, '/univers/1/membres');
  await ajouterMembre(antor, 'admin', 'Joueur');
  await sur(admin, VUE);
  const l = await lignes(await ouvrirMenuUnivers(admin));
  assert.ok(l.includes('Administration'), 'l’administrateur membre voit « Administration »');
  assert.ok(l.includes('Pour l’instance') && !l.includes('Systèmes'), 'le bloc s’intitule « Pour l’instance »');
  assert.ok(l.includes('Systèmes de jeu'));
  assert.ok(!l.includes('Membres'), 'membre Joueur : pas de « Membres »');
  await admin.keyboard.press('Escape');
});

test('P-48 : un compte sans rôle ni administration (Teo) : cadre du dehors, « Page introuvable. », aucun menu, le compte en haut à droite, sur chaque adresse de l’univers', opts, async () => {
  const sansCompte: string[] = [];
  for (const url of [VUE, FICHE, '/univers/1/cartes', '/univers/1/membres', '/univers/1/fiches/personnages']) {
    await sur(teo, url);
    await teo.getByText('Page introuvable.').waitFor();
    assert.equal(await boutonUnivers(teo).count(), 0, `${url} : pas de bouton d’univers`);
    assert.equal(await teo.getByRole('dialog', { name: /^Menu de l.univers$/ }).count(), 0);
    assert.equal(await arbre(teo).count(), 0);
    if (!(await teo.locator('header .compte-haut .menu-declencheur').isVisible())) sansCompte.push(url);
  }
  assert.deepEqual(sansCompte, [], 'adresses où le compte de Teo n’est pas en haut à droite');
});

test('P-48 : Léa ouvre l’adresse de « Membres » : « Page introuvable. » dans le cadre, son menu reste, sans « Membres »', opts, async () => {
  await sur(lea, '/univers/1/membres');
  await lea.getByText('Page introuvable.').waitFor();
  const menu = await ouvrirMenuUnivers(lea);
  const l = await lignes(menu);
  assert.ok(l.includes('Base de connaissance') && l.includes('Cartes'));
  assert.ok(!l.includes('Membres'));
  assert.equal(await arbre(lea).count(), 0, 'pas d’arbre sur « Page introuvable. »');
  await lea.keyboard.press('Escape');
});

test('P-48 step 4 : « Mes univers » n’a pas de menu d’univers, le compte est en haut à droite', opts, async () => {
  await sur(antor, '/');
  await antor.getByRole('button', { name: /Créer un univers/ }).waitFor();
  await antor.locator('header .compte-haut .menu-declencheur').waitFor({ state: 'visible' });
  assert.equal(await boutonUnivers(antor).count(), 0, `${antor.url()} ${JSON.stringify(await boutonUnivers(antor).evaluateAll('(l) => l.map((e) => e.outerHTML.slice(0, 300))'))}`);
});

test('B-160 : le menu ne liste aucune fiche, même celle qu’on vient de lire', opts, async () => {
  await sur(antor, FICHE);
  await antor.getByRole('heading', { name: 'Maître Aldric' }).first().waitFor();
  const menu = await ouvrirMenuUnivers(antor);
  assert.equal(await menu.getByText('Maître Aldric').count(), 0);
  await antor.keyboard.press('Escape');
});

test('B-170 : le menu est le même sur deux écrans de l’univers (fiche, Membres)', opts, async () => {
  await sur(antor, FICHE);
  const a = await lignes(await ouvrirMenuUnivers(antor));
  await antor.keyboard.press('Escape');
  await sur(antor, '/univers/1/membres');
  const b = await lignes(await ouvrirMenuUnivers(antor));
  await antor.keyboard.press('Escape');
  assert.deepEqual(b, a);
  // « Membres » is the current line there
  const menu = await ouvrirMenuUnivers(antor);
  assert.equal(await menu.getByRole('link', { name: /^Membres/ }).getAttribute('aria-current'), 'page');
  await antor.keyboard.press('Escape');
});

test('E-42 : Échap ferme le menu et rend le focus au bouton de l’univers', opts, async () => {
  await sur(antor, FICHE);
  const menu = await ouvrirMenuUnivers(antor);
  await antor.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
  assert.equal(await antor.evaluate("!!document.activeElement && document.activeElement.classList.contains('bouton-univers')"), true);
});

const casserUniversDuCompte = async (nom: string) => {
  const ctx = (await connecte(browser, srv.base, nom)).ctx;
  const p = await ctx.newPage();
  p.setDefaultTimeout(30000);
  const etat = { casse: true };
  await p.route((u: URL) => u.pathname === '/api/univers', (r: Any) => (etat.casse && r.request().method() === 'GET' ? r.fulfill({ status: 500, body: '{}' }) : r.continue()));
  return { ctx, p, etat };
};

test('E-42 : les univers qui ne se chargent pas : « Impossible de charger vos univers. », « Réessayer » les recharge, « Mes univers » reste', opts, async () => {
  const { ctx, p, etat } = await casserUniversDuCompte('Antor');
  await sur(p, FICHE);
  const menu = await ouvrirMenuUnivers(p);
  await menu.getByText('Impossible de charger vos univers.').waitFor();
  assert.ok((await lignes(menu)).includes('Mes univers'), 'toujours une sortie : « Mes univers »');
  assert.ok((await lignes(menu)).includes('Se déconnecter'));
  etat.casse = false;
  await menu.getByRole('button', { name: 'Réessayer' }).click();
  await menu.getByText('Impossible de charger vos univers.').waitFor({ state: 'detached' });
  await menu.locator('.rangees-univers').getByText('Lame d’Ébène', { exact: true }).waitFor({ state: 'attached' });
  assert.ok((await lignes(menu)).includes('Lame d’Ébène'), 'après « Réessayer », l’univers est listé');
  await p.screenshot({ path: join(CAPTURES, 'menu-univers-ok-apres-reessai.png') });
  await ctx.close();
});

test('E-42 : les univers du compte ne se chargent pas, le reste du menu marche : outils et lignes du rôle viennent de l’univers courant', opts, async () => {
  const { ctx, p } = await casserUniversDuCompte('Antor');
  await sur(p, FICHE);
  const menu = await ouvrirMenuUnivers(p);
  await menu.getByText('Impossible de charger vos univers.').waitFor();
  const l = await lignes(menu);
  for (const ligne of ['Base de connaissance', 'Cartes', 'Médiathèque', 'Membres', 'Paramètres', 'Historique']) {
    assert.ok(l.includes(ligne), `« ${ligne} » dans ${JSON.stringify(l)}`);
  }
  await p.screenshot({ path: join(CAPTURES, 'menu-univers-en-erreur.png') });
  await ctx.close();
});

test('E-42 : les outils qui ne se chargent pas : les lignes fixes seules, aucun message', opts, async () => {
  const ctx = (await connecte(browser, srv.base, 'Antor')).ctx;
  const p = await ctx.newPage();
  p.setDefaultTimeout(30000);
  await p.route((u: URL) => u.pathname.endsWith('/outils/entrees'), (r: Any) => r.fulfill({ status: 500, body: '{}' }));
  await sur(p, FICHE);
  const menu = await ouvrirMenuUnivers(p);
  const l = await lignes(menu);
  assert.ok(l.includes('Base de connaissance') && l.includes('Cartes') && l.includes('Membres'));
  assert.ok(!l.some((x) => /impossible|erreur|échou/i.test(x)), `aucun message d’erreur : ${JSON.stringify(l)}`);
  await ctx.close();
});

test('B-171 : le bouton de l’assistant est le dernier contrôle de la barre, sur une fiche et sur la galerie', opts, async () => {
  for (const url of [FICHE, '/univers/1/cartes']) {
    await sur(antor, url);
    const dernier = antor.locator('header.haute').locator('button, a, [role="radio"]').last();
    assert.equal(await dernier.getAttribute('title'), DEMANDE, `dernier contrôle de la barre sur ${url}`);
    assert.equal(await antor.locator('header.haute > :last-child').getAttribute('id'), 'assistant-bouton');
  }
  // the old floating button is gone: exactly one assistant button on the page
  assert.equal(await antor.getByRole('button', { name: DEMANDE }).count(), 1);
  const lea1 = await (async () => { await sur(lea, VUE); return lea.locator('header.haute button[title="' + DEMANDE + '"]').count(); })();
  assert.equal(lea1, 1, 'la joueuse a aussi le bouton, dans la barre');
});

test('B-172 : à 390 px le menu est une colonne plein écran, et l’arbre s’ouvre en tiroir', opts, async () => {
  const ctx = (await connecte(browser, srv.base, 'Antor')).ctx;
  const p = await ctx.newPage();
  p.setDefaultTimeout(30000);
  await p.setViewportSize({ width: 390, height: 844 });
  await sur(p, FICHE);
  // tree: a drawer behind the bar's button
  assert.equal(await arbre(p).isVisible(), false, 'l’arbre est fermé au départ');
  const bouton = p.getByRole('button', { name: 'Arbre de la base de connaissance' });
  await bouton.click();
  await arbre(p).waitFor({ state: 'visible' });
  await p.screenshot({ path: join(CAPTURES, 'tiroir-390.png') });
  await p.keyboard.press('Escape');
  await arbre(p).waitFor({ state: 'hidden' });
  // menu: one column, whole screen
  const menu = await ouvrirMenuUnivers(p);
  await attendreTransitions(p);
  const boite = (await menu.boundingBox())!;
  assert.deepEqual([boite.x, boite.y, boite.width, boite.height], [0, 0, 390, 844], 'le menu couvre l’écran');
  const xs = await Promise.all(['Base de connaissance', 'Cartes', 'Membres', 'Se déconnecter'].map(async (n) => {
    const b = await menu.getByRole(n === 'Se déconnecter' ? 'button' : 'link', { name: new RegExp('^' + n) }).first().boundingBox();
    return b!;
  }));
  assert.ok(xs.every((b) => b.x === xs[0]!.x), `une seule colonne : x identiques ${JSON.stringify(xs.map((b) => b.x))}`);
  assert.ok(xs[0]!.y < xs[1]!.y && xs[1]!.y < xs[2]!.y && xs[2]!.y < xs[3]!.y, 'outils, puis fonctions, puis compte, de haut en bas');
  assert.ok(xs.every((b) => b.height >= 44), `lignes de 44 px au moins : ${JSON.stringify(xs.map((b) => b.height))}`);
  await p.screenshot({ path: join(CAPTURES, 'menu-390.png') });
  await menu.getByRole('button', { name: 'Fermer' }).click();
  await menu.waitFor({ state: 'hidden' });
  await ctx.close();
});

test('B-165/B-161 : l’affichage de table (E-30) est monté sans barre, sans menu, sans assistant', opts, async () => {
  await sur(antor, '/univers/1/outils/battlemap/cartes/1/affichage');
  assert.equal(await antor.locator('header').count(), 0, 'aucune barre');
  assert.equal(await boutonUnivers(antor).count(), 0, 'aucun menu d’univers');
  assert.equal(await antor.getByRole('button', { name: DEMANDE }).count(), 0, 'aucun assistant');
  assert.equal(await antor.getByRole('complementary', { name: 'Barre latérale' }).count(), 0);
  assert.equal(await arbre(antor).count(), 0);
});

test('B-174 : l’emplacement du pied n’a aucune hauteur vide, un contenu monté dedans s’affiche en pied du cadre', opts, async () => {
  await sur(antor, FICHE);
  const mesure = (js: string) => antor.evaluate(js);
  assert.equal(await mesure("document.getElementById('pied-cadre').getBoundingClientRect().height"), 0, 'vide : aucune hauteur');
  await mesure(`(() => { const d = document.createElement('div'); d.id = 'sons-essai'; d.textContent = 'Barre des sons d’essai';
    d.style.height = '48px'; document.getElementById('pied-cadre').appendChild(d); })()`);
  const pied = antor.locator('#pied-cadre');
  await antor.getByText('Barre des sons d’essai').waitFor({ state: 'visible' });
  const boite = (await pied.boundingBox())!;
  assert.equal(Math.round(boite.height), 48, 'le pied prend la hauteur du contenu');
  const principal = (await antor.locator('main').first().boundingBox())!;
  assert.ok(boite.y >= principal.y + principal.height - 1, `le pied est sous la colonne de lecture (${boite.y} vs ${principal.y + principal.height})`);
  await antor.screenshot({ path: join(CAPTURES, 'pied-cadre.png') });
  await mesure("document.getElementById('sons-essai').remove()");
  assert.equal(await mesure("document.getElementById('pied-cadre').getBoundingClientRect().height"), 0, 'vidé de nouveau : aucune hauteur');
});
