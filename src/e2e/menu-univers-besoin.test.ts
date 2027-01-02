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
// Second pass, on the full stub world (describe at the end of the file):
//   B-170 / P-49 / B-157 : every line of the menu and of the tree of a GM and of a player opens a real screen, with the same menu
//   B-162 exclusion      : no sheet under the types of the tree
//   E-42 / states        : « / » inert while the menu is open; universe loading; lost connection; the account outside a universe at 390 px
// Third pass, complements (the two « compléments » describes at the end):
//   B-158 / B-159 layout : from 760 px, the tools on the left, each with its sentence; the rare functions on the right, a name only
//   B-159 bord           : an account that is a GM nowhere: the instance block is « Systèmes » with « Systèmes de jeu » alone
//   B-158 / B-159 / P-43 : the image library enabled enters « Pour l'univers »; a tool disabled meanwhile leaves the menu, its address is « Page introuvable. »
//   E-42 changer         : « Changer d'univers » lists the universes, the current one marked, « Mes univers » last; choosing one leads there, menu closed
//   E-42 behaviour       : the focus goes to the current line at opening; choosing a line, or a click outside, closes and gives the focus back to the button
//   B-172 / tree drawer  : focus goes in; back to the tree button after Escape and after the veil
//   B-162                : the tool's name in the bar leads to its line; « Médiathèque », « Membres », « Paramètres » have no tree
// Fourth pass:
//   B-159 / B-174        : the agentic library, in main's sidebar for an instance admin, is a line of the instance block; not for a plain GM
//   B-159 nominal        : the instance block in the order of E-42's table; choosing the library line opens E-39
//   B-159 / P-43         : a tool hidden from players is absent for Léa and for the GM in Player mode; tool lines keep « ?mode=joueur »
//   E-42 behaviour       : Escape folds « Changer d'univers » first; a control or field clicked outside closes the menu and keeps the focus
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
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
  ouvrirArbre,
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

// ---------------------------------------------------------------------------------------------------------------------------------
const UNIVERS = 'Éneria';

describe('E-42 rien ne se perd, dans le monde de départ du bouchon', { skip: skipBrowser }, () => {
  let srv: Awaited<ReturnType<typeof startServer>>;
  let browser: Any;
  let antor: Any;
  let lea: Any;
  let id = 0;

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
    antor = (await connecte(browser, srv.base, 'Antor')).page;
    lea = (await connecte(browser, srv.base, 'Léa')).page;
    // the universe where Antor is GM and Léa is a player, with the most sheets
    const moi = (await (await antor.request.get('/api/univers')).json()) as Array<{ id: number; nom: string }>;
    const elle = (await (await lea.request.get('/api/univers')).json()) as Array<{ id: number; nom: string }>;
    const commun = moi.find((u) => u.nom.startsWith(UNIVERS) && elle.some((e) => e.id === u.id)) ?? moi.find((u) => elle.some((e) => e.id === u.id));
    assert.ok(commun, `un univers commun : ${JSON.stringify(moi)} / ${JSON.stringify(elle)}`);
    id = commun.id;
  });

  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const aller = async (p: Any, url: string) => {
    await p.goto(url);
    await attendre(p);
  };
  const menuDialogue = (p: Any) => p.getByRole('dialog', { name: /^Menu de l.univers$/ });

  const lireLiens = async (racine: Any): Promise<Array<{ nom: string; href: string }>> => {
    const liens: Array<{ nom: string; href: string }> = [];
    for (const a of await racine.getByRole('link').all()) {
      liens.push({ nom: ((await a.innerText()) as string).split('\n')[0]!.trim(), href: (await a.getAttribute('href'))! });
    }
    return liens;
  };

  /** The links of the open menu, as « name » → address. The first text line of a link is its name, the second its sentence. */
  const liensMenu = async (p: Any): Promise<Array<{ nom: string; href: string }>> => {
    const menu = await ouvrirMenuUnivers(p);
    await menu.getByRole('link', { name: /^Cartes/ }).waitFor();
    await attendre(p);
    const liens = await lireLiens(menu);
    await p.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    return liens;
  };
  const liensArbre = async (p: Any): Promise<Array<{ nom: string; href: string }>> => {
    const arbre = await ouvrirArbre(p);
    await arbre.getByRole('link', { name: 'Comptes-rendus' }).waitFor();
    await attendre(p);
    return lireLiens(arbre);
  };

  const parcourir = async (p: Any, attendues: string[]) => {
    await aller(p, `/univers/${id}`);
    const menu = await liensMenu(p);
    const noms = menu.map((l) => l.nom);
    for (const nom of attendues) assert.ok(noms.includes(nom), `la ligne « ${nom} » est au menu : ${JSON.stringify(noms)}`);
    const arbre = await liensArbre(p);
    const pertes: string[] = [];
    for (const { nom, href } of [...menu, ...arbre]) {
      await aller(p, href);
      if (await p.getByText('Page introuvable.').count()) pertes.push(`« ${nom} » (${href}) : Page introuvable.`);
      // inside this universe: the button of the universe, no sidebar, the same menu
      if (new RegExp(`^/univers/[^/]+`).test(new URL(p.url()).pathname)) {
        if ((await p.locator('header .bouton-univers').count()) !== 1) pertes.push(`« ${nom} » : pas de bouton d’univers`);
        if (await p.getByRole('complementary', { name: 'Barre latérale' }).count()) pertes.push(`« ${nom} » : une barre latérale`);
        const ici = (await liensMenu(p)).map((l) => l.nom);
        if (JSON.stringify(ici) !== JSON.stringify(noms)) pertes.push(`« ${nom} » : menu différent ${JSON.stringify(ici)}`);
      }
    }
    assert.deepEqual(pertes, []);
  };

  test('B-157/B-170 : chaque ligne du menu et de l’arbre du MJ ouvre son écran, avec le même menu partout', async () => {
    await parcourir(antor, [
      'Base de connaissance', 'Cartes', 'Concepteur de vaisseaux', 'Médiathèque', 'Sons', 'Membres', 'Paramètres',
      'Accès par API', 'Historique', 'Mes univers', 'Systèmes de jeu', 'Sonothèque', 'Mes jetons d’API',
    ].filter((n) => n !== 'Mes univers'));
  });

  test('B-157/B-170 : chaque ligne du menu et de l’arbre de la joueuse ouvre son écran', async () => {
    await parcourir(lea, ['Base de connaissance', 'Cartes', 'Médiathèque', 'Systèmes de jeu', 'Mes jetons d’API']);
  });

  test('B-162 : l’arbre ne liste que les types, aucune fiche sous eux', async () => {
    const reponse = await antor.request.get(`/api/univers/${id}/fiches`);
    assert.equal(reponse.status(), 200);
    const corps = (await reponse.json()) as Any;
    const fiches = (Array.isArray(corps) ? corps : corps.fiches) as Array<{ id: number; titre: string }>;
    assert.ok(fiches.length >= 3, `des fiches dans le monde de départ : ${fiches.length}`);
    await aller(antor, `/univers/${id}/fiche/${fiches[0]!.id}`);
    const arbre = await ouvrirArbre(antor);
    await arbre.getByRole('link', { name: 'Personnages' }).waitFor();
    await attendre(antor);
    const lignes = ((await arbre.innerText()) as string).split('\n').map((l) => l.trim()).filter(Boolean);
    const fuites = fiches.map((f) => f.titre).filter((t) => lignes.includes(t));
    assert.deepEqual(fuites, [], 'titres de fiches dans l’arbre');
    const liens = (await lireLiens(arbre)).map((l) => l.href);
    assert.deepEqual(liens.filter((h) => /\/fiche\//.test(h)), [], 'aucun lien de l’arbre ne mène à une fiche');
  });

  test('E-42 : « / » ne fait rien tant que le menu est ouvert', async () => {
    await aller(antor, `/univers/${id}`);
    const menu = await ouvrirMenuUnivers(antor);
    await menu.getByRole('link', { name: /^Cartes/ }).waitFor();
    await antor.keyboard.press('/');
    assert.equal(await antor.getByRole('dialog').count(), 1, 'le menu reste le seul dialogue');
    assert.equal(await menu.isVisible(), true);
    await antor.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    await antor.keyboard.press('/');
    await antor.getByRole('dialog').first().waitFor({ state: 'visible' });
    assert.equal(await menuDialogue(antor).isVisible(), false);
    await antor.keyboard.press('Escape');
  });

  test('cadre documents : univers en cours de chargement, bouton « … » désactivé, la recherche déjà là', async () => {
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    let lacher: () => void = () => {};
    const attente = new Promise<void>((r) => (lacher = r));
    await aller(page, `/univers/${id}`);
    const adresse = new URL(page.url()).pathname; // the universe's own address (its readable reference)
    // nothing about the universe has answered yet: neither its own read nor the account's list
    await page.route((u: URL) => /^\/api\/univers(\/[^/]+)?$/.test(u.pathname), async (r: Any) => {
      await attente;
      await r.continue();
    });
    await page.goto(adresse);
    const bouton = page.locator('header .bouton-univers');
    await bouton.waitFor({ state: 'visible' });
    assert.equal(await bouton.isDisabled(), true, 'le bouton de l’univers est désactivé');
    assert.ok(((await bouton.innerText()) as string).includes('…'), 'il montre « … »');
    assert.equal(await page.locator('header').getByRole('button', { name: /Rechercher/ }).or(page.locator('header').getByRole('link', { name: /Rechercher/ })).count(), 1);
    lacher();
    await page.waitForFunction("!document.querySelector('header .bouton-univers').disabled");
    await ctx.close();
  });

  test('E-42 : connexion perdue, le bandeau le dit, le menu reste ouvert et ses liens mènent', async () => {
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await aller(page, `/univers/${id}`);
    const menu = await ouvrirMenuUnivers(page);
    await menu.getByRole('link', { name: /^Membres/ }).waitFor();
    await ctx.setOffline(true);
    await page.getByText('Connexion perdue. Ce que vous voyez peut être dépassé ; rien n’est enregistré tant qu’elle ne revient pas.').waitFor();
    assert.equal(await menu.isVisible(), true, 'le menu reste ouvert');
    await menu.getByRole('link', { name: /^Membres/ }).click();
    await page.waitForURL(/\/membres$/);
    await ctx.setOffline(false);
    await ctx.close();
  });

  test('hors univers : le compte est en haut à droite, l’initiale seule à 390 px, son menu porte jetons et déconnexion', async () => {
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    for (const url of ['/', '/systemes']) {
      await aller(page, url);
      const bouton = page.locator('header .compte-haut button').first();
      await bouton.waitFor({ state: 'visible' });
      const boite = (await bouton.boundingBox())!;
      assert.ok(boite.x > 1280 / 2 && boite.y < 80, `${url} : en haut à droite (${boite.x}, ${boite.y})`);
      assert.match((await bouton.innerText()) as string, /antor/i, `${url} : initiale et nom`);
      assert.equal(await page.locator('aside').getByText('Se déconnecter').count(), 0);
      assert.equal(await page.locator('aside .menu-declencheur').count(), 0, `${url} : plus de compte dans la barre latérale`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await aller(page, '/systemes');
    const bouton = page.locator('header .compte-haut button').first();
    const texte = ((await bouton.innerText()) as string).trim();
    assert.match(texte, /^A[A-Z]?$/, `390 px : l’initiale seule, sans le nom : « ${texte} »`);
    assert.ok(await bouton.getAttribute('aria-label'), 'le bouton garde un libellé de compte');
    await bouton.click();
    await page.getByText('Mes jetons d’API').waitFor({ state: 'visible' });
    await page.getByText('Se déconnecter').waitFor({ state: 'visible' });
    await ctx.close();
  });
});

// ---------------------------------------------------------------------------------------------------------------------------------
describe('E-42 compléments, dans le monde de départ du bouchon', { skip: skipBrowser }, () => {
  let srv: Awaited<ReturnType<typeof startServer>>;
  let browser: Any;
  let antor: Any;
  let uid = 0;
  let sid = 0;

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
    antor = (await connecte(browser, srv.base, 'Antor')).page;
    const u = ((await (await antor.request.get('/api/univers')).json()) as Any[]).find((x) => x.nom === "Éneria d'essai");
    uid = u.id;
    sid = u.systemeId ?? u.systeme_id ?? u.systeme?.id;
  });

  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const aller = async (url: string) => {
    await antor.goto(url);
    await attendre(antor);
  };
  const dialogue = () => antor.getByRole('dialog', { name: /^Menu de l.univers$/ });
  const ligne = (menu: Any, nom: string) => menu.getByRole('link', { name: new RegExp(`^${nom}`) });
  /** The menu of a freshly loaded overview, once its tool lines have answered. */
  const menuCharge = async () => {
    await aller(`/univers/${uid}`);
    const menu = await ouvrirMenuUnivers(antor);
    await ligne(menu, 'Concepteur de vaisseaux').waitFor();
    return menu;
  };
  const activer = async (outil: string, active: boolean) => {
    const r = await antor.request.put(`/api/systemes/${sid}/outils/${outil}/activation`, { data: { active } });
    assert.ok(r.status() < 300, `${outil} activation ${active} : ${r.status()}`);
  };
  const boite = async (menu: Any, nom: string) => (await ligne(menu, nom).boundingBox())!;

  test('B-158/B-159 : les outils à gauche, chacun avec sa phrase ; les fonctions à droite, un nom seul', async () => {
    const menu = await menuCharge();
    const texte = async (nom: string) => ((await ligne(menu, nom).innerText()) as string).split('\n').map((l) => l.trim()).filter(Boolean);
    assert.deepEqual(await texte('Base de connaissance'), ['Base de connaissance', 'Vue d’ensemble, fiches par type, aventures, comptes-rendus']);
    assert.deepEqual(await texte('Cartes'), ['Cartes', 'Les cartes de l’univers : galaxie, battle maps, cartes illustrées']);
    assert.deepEqual(await texte('Concepteur de vaisseaux'), ['Concepteur de vaisseaux', 'Dessiner un vaisseau et chiffrer son coût']);
    for (const nom of ['Médiathèque', 'Membres', 'Paramètres', 'Accès par API', 'Historique', 'Systèmes de jeu']) {
      assert.deepEqual(await texte(nom), [nom], `« ${nom} » n’a pas de phrase`);
    }
    const gauche = await Promise.all(['Base de connaissance', 'Cartes', 'Concepteur de vaisseaux'].map((n) => boite(menu, n)));
    const droite = await Promise.all(['Médiathèque', 'Membres', 'Systèmes de jeu'].map((n) => boite(menu, n)));
    const bordGauche = Math.max(...gauche.map((b) => b.x + b.width));
    assert.ok(droite.every((b) => b.x >= bordGauche), `les fonctions sont à droite des outils (${bordGauche} / ${droite.map((b) => b.x)})`);
  });

  test('B-159/P-43 : la bibliothèque d’images activée entre dans « Pour l’univers » ; un outil désactivé entre-temps quitte le menu et son adresse répond « Page introuvable. »', async () => {
    await activer('battlemap/assets', true);
    let menu = await menuCharge();
    await ligne(menu, 'Bibliothèque d').waitFor();
    const lib = await boite(menu, 'Bibliothèque d');
    assert.ok(lib.x > (await boite(menu, 'Cartes')).x + 100, 'la bibliothèque d’images est dans la colonne de droite');
    assert.ok(lib.y > (await boite(menu, 'Médiathèque')).y && lib.y < (await boite(menu, 'Membres')).y, 'entre « Médiathèque » et « Membres »');

    await activer('battlemap/generation', false); // it requires the library: disabled first
    await activer('battlemap/assets', false);
    await activer('swn/vaisseaux', false);
    try {
      await aller(`/univers/${uid}`);
      const entrees = antor.waitForResponse((r: Any) => r.url().includes('/outils/entrees'));
      await antor.reload();
      await entrees;
      await attendre(antor);
      menu = await ouvrirMenuUnivers(antor);
      await ligne(menu, 'Cartes').waitFor();
      assert.equal(await ligne(menu, 'Concepteur de vaisseaux').count(), 0, 'désactivé : absent du menu');
      assert.equal(await ligne(menu, 'Bibliothèque d').count(), 0, 'désactivée : absente du menu');
      for (const outil of ['swn/vaisseaux', 'battlemap/assets']) {
        await aller(`/univers/${uid}/outils/${outil}`);
        await antor.getByText('Page introuvable.').waitFor();
      }
    } finally {
      await activer('swn/vaisseaux', true);
    }
  });

  test('E-42 : « Changer d’univers » liste les univers, le courant marqué, puis « Mes univers » ; en choisir un autre y mène, menu fermé', async () => {
    const tous = (await (await antor.request.get('/api/univers')).json()) as Array<{ id: number; nom: string }>;
    const autre = tous.find((u) => u.id !== uid)!;
    assert.ok(autre, 'Antor a au moins deux univers dans le monde de départ');
    const menu = await menuCharge();
    const bascule = menu.getByRole('button', { name: /Changer d.univers/ });
    assert.equal(await bascule.getAttribute('aria-expanded'), 'false');
    await bascule.click();
    assert.equal(await bascule.getAttribute('aria-expanded'), 'true');
    const rangees = menu.locator('.rangees-univers');
    for (const u of tous) await rangees.getByText(u.nom, { exact: true }).waitFor({ state: 'attached' });
    await menu.getByRole('link', { name: 'Mes univers' }).waitFor();
    // the current universe carries a check: it is the only row with a drawing
    const marques = rangees.getByRole('link').filter({ has: antor.locator('svg') });
    assert.equal(await marques.count(), 1, 'un seul univers marqué');
    assert.match((await marques.innerText()) as string, /Éneria d'essai/);
    await rangees.getByRole('link').filter({ has: antor.getByText(autre.nom, { exact: true }) }).click();
    await antor.locator('header .bouton-univers').getByText(autre.nom, { exact: true }).waitFor();
    assert.equal(await dialogue().isVisible(), false, 'le menu est fermé');
  });

  const focusSurBouton = async (quand: string) => {
    await antor
      .waitForFunction("document.activeElement?.classList.contains('bouton-univers')", undefined, { timeout: 5000 })
      .catch(async () => {
        assert.fail(`${quand} : le focus n’est pas revenu au bouton de l’univers, il est sur <${await antor.evaluate('document.activeElement.tagName.toLowerCase()')}>`);
      });
  };

  test('E-42 : à l’ouverture le focus va à la ligne courante ; choisir une ligne ferme le menu et rend le focus au bouton de l’univers', async () => {
    await aller(`/univers/${uid}/membres`);
    const menu = await ouvrirMenuUnivers(antor);
    await antor.waitForFunction("document.activeElement?.getAttribute('aria-current') === 'page'");
    assert.match((await antor.evaluate('document.activeElement.innerText')) as string, /^Membres/);
    await ligne(menu, 'Paramètres').click();
    await antor.getByRole('heading', { name: 'Paramètres', level: 1 }).waitFor();
    await menu.waitFor({ state: 'hidden' });
    await focusSurBouton('après le choix d’une ligne');
  });

  test('E-42 : un clic hors du menu le ferme et rend le focus au bouton de l’univers', async () => {
    await aller(`/univers/${uid}/membres`);
    const menu = await ouvrirMenuUnivers(antor);
    await antor.waitForFunction("document.activeElement?.getAttribute('aria-current') === 'page'");
    const b = (await menu.boundingBox())!;
    // beside the menu, on the page's background: nothing there takes the focus
    await antor.mouse.click(1270, b.y + b.height - 10);
    await menu.waitFor({ state: 'hidden' });
    assert.equal(new URL(antor.url()).pathname.endsWith('/membres'), true, 'le clic hors du menu n’a pas navigué');
    await focusSurBouton('après un clic hors du menu');
  });

  test('B-159/B-174 : l’administrateur membre a « Bibliothèque agentique » dans le bloc de l’instance, comme dans la barre latérale d’avant ; le MJ non administrateur ne l’a pas', async () => {
    const { ctx, page } = await connecte(browser, srv.base, 'Admin');
    const membre = await antor.request.post(`/api/univers/${uid}/membres`, { data: { username: 'admin', role: 'joueur' } });
    assert.ok(membre.status() < 300 || membre.status() === 409, `${membre.status()} ${await membre.text()}`);
    await page.goto(`/univers/${uid}`);
    await attendre(page);
    const menu = await ouvrirMenuUnivers(page);
    await ligne(menu, 'Administration').waitFor();
    assert.equal(await ligne(menu, 'Bibliothèque agentique').count(), 1, 'la ligne « Bibliothèque agentique » est au menu');
    assert.equal(await ligne(menu, 'Bibliothèque agentique').getAttribute('href'), '/administration/bibliotheque');
    await ctx.close();
    assert.equal(await ligne(await menuCharge(), 'Bibliothèque agentique').count(), 0, 'un MJ non administrateur ne l’a pas');
  });

  test('B-159 : chez l’administrateur MJ de l’univers, le bloc de l’instance suit l’ordre de E-42 et « Bibliothèque agentique » ouvre E-39', async () => {
    const { ctx, page } = await connecte(browser, srv.base, 'Admin');
    const cree = await page.request.post('/api/univers', { data: { nom: 'Atelier de l’administrateur' } });
    assert.equal(cree.status(), 201, await cree.text());
    const { id } = (await cree.json()) as { id: number };
    await page.goto(`/univers/${id}`);
    await attendre(page);
    const menu = await ouvrirMenuUnivers(page);
    await ligne(menu, 'Bibliothèque agentique').waitFor();
    await ligne(menu, 'Sonothèque').waitFor();
    // block titles may be drawn in capitals: compare without case
    const l = ((await menu.innerText()) as string).split('\n').map((x) => x.trim().toLocaleLowerCase('fr')).filter(Boolean);
    assert.deepEqual(
      l.slice(l.indexOf('pour l’instance'), l.indexOf('compte')),
      ['pour l’instance', 'systèmes de jeu', 'sonothèque', 'administration', 'bibliothèque agentique'],
    );
    await ligne(menu, 'Bibliothèque agentique').click();
    await page.getByRole('heading', { name: 'Bibliothèque agentique', exact: true }).waitFor();
    assert.equal(new URL(page.url()).pathname, '/administration/bibliotheque');
    assert.equal(await page.getByText('Page introuvable.').count(), 0);
    await ctx.close();
  });

  /** A new sheet of the seeded universe: a screen where the GM has the « Mode » toggle. */
  const ficheDuMonde = async (titre: string) => {
    const r = await antor.request.post(`/api/univers/${uid}/fiches`, { data: { type: 'personnage', titre, charge: { pj: false } } });
    assert.equal(r.status(), 201, await r.text());
    return `/univers/${uid}/fiche/${((await r.json()) as { id: number }).id}`;
  };

  test('B-159/P-43 : un outil caché aux joueurs manque à la joueuse et au MJ en Mode Joueur ; en Mode Joueur les lignes d’outil gardent le mode', async () => {
    const visibilite = async (joueur: boolean) => {
      const r = await antor.request.put(`/api/systemes/${sid}/outils/swn/vaisseaux/visibilite`, { data: { mj: true, joueur } });
      assert.equal(r.status(), 204, await r.text());
    };
    const { ctx, page } = await connecte(browser, srv.base, 'Léa');
    /** The menu of a freshly loaded overview, once the server has listed the tools. */
    const outilsListes = async (p: Any, url: string) => {
      const reponse = p.waitForResponse((r: Any) => r.url().includes('/outils/entrees'));
      await p.goto(url);
      await reponse;
      await attendre(p);
      return ouvrirMenuUnivers(p);
    };
    try {
      let menu = await outilsListes(page, `/univers/${uid}`);
      await ligne(menu, 'Concepteur de vaisseaux').waitFor();
      await visibilite(false);
      menu = await outilsListes(page, `/univers/${uid}`);
      await ligne(menu, 'Cartes').waitFor();
      assert.equal(await ligne(menu, 'Concepteur de vaisseaux').count(), 0, 'caché aux joueurs : absent du menu de Léa');

      await menuCharge(); // the GM, in GM mode, keeps it
      await antor.keyboard.press('Escape');
      await aller(await ficheDuMonde('Sœur Ysolde'));
      await antor.getByRole('radio', { name: 'Mode Joueur' }).click();
      await antor.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
      menu = await ouvrirMenuUnivers(antor);
      await ligne(menu, 'Cartes').waitFor();
      await attendre(antor);
      await ligne(menu, 'Concepteur de vaisseaux').waitFor({ state: 'detached' });

      await visibilite(true);
      await aller(await ficheDuMonde('Dame Ermengarde')); // reloaded: the tools are listed anew
      await antor.getByRole('radio', { name: 'Mode Joueur' }).click();
      await antor.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
      menu = await ouvrirMenuUnivers(antor);
      await ligne(menu, 'Concepteur de vaisseaux').waitFor();
      assert.match((await ligne(menu, 'Concepteur de vaisseaux').getAttribute('href'))!, /[?&]mode=joueur/, 'la ligne d’outil garde le Mode Joueur');
      await ligne(menu, 'Concepteur de vaisseaux').click();
      await antor.waitForURL((u: URL) => u.pathname.endsWith('/outils/swn/vaisseaux'));
      assert.equal(new URL(antor.url()).searchParams.get('mode'), 'joueur');
    } finally {
      await visibilite(true);
      await ctx.close();
    }
  });

  test('E-42 : un clic sur un contrôle ou un champ hors du menu le ferme et lui laisse le focus ; Échap replie d’abord « Changer d’univers »', async () => {
    const menu = await menuCharge();
    const bascule = menu.getByRole('button', { name: /Changer d.univers/ });
    await bascule.click();
    await antor.keyboard.press('Escape');
    assert.equal(await bascule.getAttribute('aria-expanded'), 'false', 'le premier Échap replie la liste');
    assert.equal(await menu.isVisible(), true, 'et laisse le menu ouvert');
    await antor.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });

    // a control of the bar, outside the menu
    await aller(await ficheDuMonde('Frère Odon'));
    await ouvrirMenuUnivers(antor);
    await antor.waitForFunction("document.activeElement?.getAttribute('aria-current') === 'page'");
    const bascule2 = antor.locator('header').getByRole('radio', { name: 'Mode Joueur' });
    await bascule2.click();
    await antor.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
    await dialogue().waitFor({ state: 'hidden' });
    assert.equal(await bascule2.evaluate((e: Any) => e === e.ownerDocument.activeElement), true, 'le contrôle cliqué garde le focus');

    // a field of the page under the menu
    await aller(`/univers/${uid}/parametres`);
    await antor.getByRole('heading', { name: 'Paramètres', level: 1 }).waitFor();
    await ouvrirMenuUnivers(antor);
    await antor.waitForFunction("document.activeElement?.getAttribute('aria-current') === 'page'");
    const panneau = (await dialogue().boundingBox())!;
    const champs = antor.locator('main.principal').locator('input[type="text"], input:not([type]), textarea');
    let champ: Any;
    for (const c of await champs.all()) {
      const b = await c.boundingBox();
      if (b && (b.x > panneau.x + panneau.width || b.y > panneau.y + panneau.height || b.x + b.width - 5 > panneau.x + panneau.width)) {
        champ = c;
        break;
      }
    }
    assert.ok(champ, 'un champ de « Paramètres » hors du panneau');
    const b = (await champ.boundingBox())!;
    await antor.mouse.click(b.x + b.width - 5, b.y + b.height / 2);
    await dialogue().waitFor({ state: 'hidden' });
    assert.equal(await champ.evaluate((e: Any) => e === e.ownerDocument.activeElement), true, 'le champ cliqué garde le focus');
  });

  test('B-162 : le nom de l’outil dans la barre mène à sa ligne ; « Médiathèque », « Membres » et « Paramètres » n’ont pas d’arbre', async () => {
    const arbre = antor.getByRole('complementary', { name: 'Arbre', exact: true });
    await aller(`/univers/${uid}/fiches/personnage`);
    await arbre.waitFor({ state: 'visible' });
    const vue = await (async () => {
      const menu = await ouvrirMenuUnivers(antor);
      const href = (await ligne(menu, 'Base de connaissance').getAttribute('href'))!;
      await antor.keyboard.press('Escape');
      return href;
    })();
    await antor.locator('header').getByRole('link', { name: 'Base de connaissance', exact: true }).click();
    await antor.waitForURL((u: URL) => u.pathname === vue);
    for (const [ecran, titre] of [['mediatheque', 'Médiathèque'], ['membres', 'Membres'], ['parametres', 'Paramètres']] as const) {
      await aller(`/univers/${uid}/${ecran}`);
      await antor.getByRole('heading', { name: titre, level: 1 }).waitFor();
      await antor.locator('header').getByRole('link', { name: titre, exact: true }).waitFor();
      assert.equal(await arbre.count(), 0, `« ${titre} » n’a pas d’arbre`);
    }
  });

  test('B-172 : au téléphone, le tiroir de l’arbre prend le focus, et le rend à son bouton après Échap et après le voile', async () => {
    const { ctx, page } = await connecte(browser, srv.base, 'Antor');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/univers/${uid}/fiches/personnage`);
    await attendre(page);
    const arbre = page.getByRole('complementary', { name: 'Arbre', exact: true });
    const bouton = page.getByRole('button', { name: 'Arbre de la base de connaissance' });
    for (const fermeture of ['Échap', 'le voile']) {
      await bouton.click();
      await arbre.waitFor({ state: 'visible' });
      assert.equal(await bouton.getAttribute('aria-expanded'), 'true');
      await page.waitForFunction("!!document.activeElement?.closest('aside')");
      if (fermeture === 'Échap') await page.keyboard.press('Escape');
      else await page.mouse.click(380, 400);
      await arbre.waitFor({ state: 'hidden' });
      await page
        .waitForFunction("document.activeElement?.getAttribute('aria-label') === 'Arbre de la base de connaissance'", undefined, { timeout: 5000 })
        .catch(() => assert.fail(`après ${fermeture} : le focus n’est pas revenu au bouton de l’arbre`));
    }
    await ctx.close();
  });
});

describe('E-42 compléments, un compte MJ nulle part', { skip: skipBrowser }, () => {
  let srv: Awaited<ReturnType<typeof startServer>>;
  let browser: Any;

  before(async () => {
    srv = await startServer();
    browser = await launch();
  });

  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  test('B-159 : une joueuse MJ nulle part voit « Systèmes » avec « Systèmes de jeu » seul, sans « Sonothèque » ni « Pour l’instance »', async () => {
    const antor = (await connecte(browser, srv.base, 'Antor')).page;
    const lea = (await connecte(browser, srv.base, 'Léa')).page;
    const cree = await antor.request.post('/api/univers', { data: { nom: 'Lame d’Ébène' } });
    assert.equal(cree.status(), 201, await cree.text());
    const { id } = (await cree.json()) as { id: number };
    const membre = await antor.request.post(`/api/univers/${id}/membres`, { data: { username: 'lea', role: 'joueur' } });
    assert.ok(membre.status() < 300, `${membre.status()} ${await membre.text()}`);
    await lea.goto(`/univers/${id}`);
    await attendre(lea);
    const menu = await ouvrirMenuUnivers(lea);
    await menu.getByRole('link', { name: /^Systèmes de jeu/ }).waitFor();
    const l = ((await menu.innerText()) as string).split('\n').map((x) => x.trim()).filter(Boolean);
    // the block titles are drawn in capitals by some themes: compare without case
    const bas = l.map((x) => x.toLocaleLowerCase('fr'));
    assert.ok(bas.includes('systèmes'), `titre « Systèmes » : ${JSON.stringify(l)}`);
    assert.ok(!bas.includes('pour l’instance'), JSON.stringify(l));
    assert.ok(!bas.includes('sonothèque'), JSON.stringify(l));
  });
});
