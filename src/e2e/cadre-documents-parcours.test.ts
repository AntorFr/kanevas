// ecrans: fiche, cartes
// temoin: fiche, cartes
// sujet: cadre
// kanevas-navigation-univers-menu-cadre : le cadre documents (barre du haut, arbre, menu sur le bouton de l'univers, pied).
//
// TEST PLAN (valeurs écrites à la main, depuis la fiche de tâche)
//   nominal   : Antor (MJ) ouvre le menu depuis une fiche, choisit « Cartes » → galerie, sans arbre, « Cartes » courante au menu
//   droits    : Léa (joueuse) ouvre le menu : ni « Membres », ni « Paramètres », ni « Historique »
//   téléphone : 390 px, le menu prend tout l'écran en une colonne ; l'arbre s'ouvre en tiroir depuis la barre, Échap le ferme
//   recherche : « Rechercher » ouvre l’ouverture rapide (E-44) ; le titre garde l’ancien libellé (inventaire des écrans)
//   pied      : un contenu posé dans #pied-cadre s'affiche sous la colonne de lecture et hors d'elle ; vide, hauteur nulle
//   panne visée : une barre latérale qui reste dans l'univers ; un pied qui garde une hauteur vide ou qui s'insère dans la colonne
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  type Any,
  ajouterMembre,
  allerMembres,
  attendre,
  connecte,
  creerFiche,
  creerUnivers,
  launch,
  ouvrirMenuUnivers,
  skipBrowser,
  startServer,
} from './harnais.test.js';

const opts = { skip: skipBrowser };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
let fiche = '';

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  await creerUnivers(antor, 'Lame d’Ébène');
  await allerMembres(antor);
  await ajouterMembre(antor, 'lea', 'Joueur');
  await creerFiche(antor, 'personnage', 'Maître Aldric');
  fiche = new URL(antor.url()).pathname;
});

after(async () => {
  if (skipBrowser) return;
  await browser?.close();
  srv?.stop();
});

const racine = (p: Any) => new URL(p.url()).pathname.match(/^\/univers\/[^/]+/)![0];

test('Antor : du menu à la galerie « Cartes », sans arbre, « Cartes » courante', opts, async () => {
  await antor.setViewportSize({ width: 1280, height: 800 });
  await antor.goto(fiche);
  await attendre(antor);
  await antor.getByRole('complementary', { name: 'Arbre', exact: true }).waitFor();
  assert.equal(await antor.getByRole('complementary', { name: 'Barre latérale' }).count(), 0, 'plus de barre latérale dans un univers');
  const menu = await ouvrirMenuUnivers(antor);
  await menu.getByRole('link', { name: /^Cartes/ }).click();
  await attendre(antor);
  assert.match(new URL(antor.url()).pathname, /\/cartes$/);
  assert.equal(await antor.getByRole('complementary', { name: 'Arbre', exact: true }).count(), 0, 'la galerie n’a pas d’arbre');
  const m2 = await ouvrirMenuUnivers(antor);
  const courant = m2.locator('[aria-current="page"]');
  assert.match(await courant.first().innerText(), /Cartes/);
});

test('Léa : le menu n’a ni Membres, ni Paramètres, ni Historique', opts, async () => {
  await lea.setViewportSize({ width: 1280, height: 800 });
  await lea.goto(racine(antor));
  await attendre(lea);
  const menu = await ouvrirMenuUnivers(lea);
  for (const nom of ['Membres', 'Paramètres', 'Historique']) {
    assert.equal(await menu.getByRole('link', { name: nom, exact: true }).count(), 0, nom);
  }
  assert.ok(await menu.getByRole('link', { name: /^Cartes/ }).count());
});

test('390 px : le menu est une colonne plein écran, l’arbre un tiroir ouvert depuis la barre, Échap le ferme', opts, async () => {
  await antor.setViewportSize({ width: 390, height: 800 });
  await antor.goto(racine(antor));
  await attendre(antor);
  const menu = await ouvrirMenuUnivers(antor);
  const boite = await menu.boundingBox();
  assert.ok(boite.width >= 389 && boite.height >= 799, `plein écran : ${JSON.stringify(boite)}`);
  const colonnes = await menu.locator('.colonnes').evaluate((el: Any) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  assert.equal(colonnes, 1);
  await antor.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
  const bouton = antor.getByRole('button', { name: 'Arbre de la base de connaissance' });
  assert.equal(await bouton.getAttribute('aria-expanded'), 'false');
  await bouton.click();
  assert.equal(await bouton.getAttribute('aria-expanded'), 'true');
  const arbre = antor.getByRole('complementary', { name: 'Arbre', exact: true });
  await arbre.getByRole('link', { name: 'Comptes-rendus', exact: true }).waitFor({ state: 'visible' });
  await antor.keyboard.press('Escape');
  await antor.waitForFunction(() => document.querySelector('.bouton-arbre')?.getAttribute('aria-expanded') === 'false');
  await antor.waitForFunction(() => document.activeElement?.classList.contains('bouton-arbre'));
});

test('« Rechercher » mène à la recherche', opts, async () => {
  await antor.setViewportSize({ width: 1280, height: 800 });
  await antor.goto(fiche);
  await attendre(antor);
  const avant = new URL(antor.url()).pathname;
  await antor.getByRole('button', { name: 'Rechercher', exact: true }).click();
  await antor.getByRole('dialog', { name: 'Ouvrir…' }).waitFor();
  assert.equal(new URL(antor.url()).pathname, avant);
});

test('pied du cadre : vide il n’a aucune hauteur ; garni il s’affiche sous la colonne de lecture et hors d’elle', opts, async () => {
  await antor.setViewportSize({ width: 1280, height: 800 });
  await antor.goto(fiche);
  await attendre(antor);
  const pied = antor.locator('#pied-cadre');
  assert.equal(await pied.count(), 1);
  assert.equal((await pied.evaluate((el: Any) => el.getBoundingClientRect().height)), 0, 'vide : hauteur nulle');
  await pied.evaluate((el: Any) => {
    const b = document.createElement('div');
    b.id = 'pied-essai';
    b.style.height = '48px';
    b.textContent = 'Lecture';
    el.appendChild(b);
  });
  const mesures = await antor.evaluate(() => {
    const p = document.querySelector('#pied-cadre')!;
    const c = document.querySelector('main.principal')!;
    return { pied: p.getBoundingClientRect().toJSON(), colonne: c.getBoundingClientRect().toJSON(), dans: c.contains(p) };
  });
  assert.equal(mesures.dans, false, 'hors de la colonne de lecture');
  assert.ok(mesures.pied.height >= 48, `le pied a sa hauteur : ${mesures.pied.height}`);
  assert.ok(mesures.pied.top >= mesures.colonne.top, 'le pied est sous le début de la colonne');
  assert.ok(mesures.pied.bottom <= 800 + 0.5, 'le pied est dans l’écran');
  assert.ok(await antor.locator('#pied-essai').isVisible());
  await pied.evaluate((el: Any) => el.replaceChildren());
  assert.equal((await pied.evaluate((el: Any) => el.getBoundingClientRect().height)), 0, 'revidé : hauteur nulle');
});

// Barre haute des documents (réouverture verify) : « / » + icône + nom de l'outil, droite tenue sans fil d'Ariane, nom jusqu'à 200 px.
const mesurerBarre = (p: Any) =>
  p.evaluate(() => {
    const barre = document.querySelector('.haute-doc')!;
    const r = (s: string) => barre.querySelector(s)?.getBoundingClientRect().toJSON() ?? null;
    const nom = barre.querySelector('.nom-outil') as HTMLElement | null;
    return {
      sep: barre.querySelector('.sep-outil')?.textContent ?? null,
      icone: !!nom?.querySelector('svg'),
      nom: r('.nom-outil'),
      libelle: nom?.querySelector('.tronque') as HTMLElement | null ? { sw: (nom!.querySelector('.tronque') as HTMLElement).scrollWidth, cw: (nom!.querySelector('.tronque') as HTMLElement).clientWidth, texte: nom!.innerText } : null,
      recherche: r('.recherche-haute'),
      barre: barre.getBoundingClientRect().toJSON(),
    };
  });

test('barre haute à 1440 px sur Cartes : « / », icône et nom de l’outil, Rechercher à droite, nom entier', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await antor.goto(`${racine(antor)}/cartes`);
  await attendre(antor);
  const m = await mesurerBarre(antor);
  assert.equal(m.sep, '/');
  assert.ok(m.icone, 'icône de l’outil');
  assert.match(m.libelle.texte, /Cartes/);
  assert.ok(m.libelle.sw <= m.libelle.cw, 'le nom n’est pas coupé');
  assert.ok(m.recherche.left > m.nom.right + 100, `Rechercher repoussé à droite : nom ${m.nom.right}, recherche ${m.recherche.left}`);
  assert.ok(m.barre.right - (m.recherche.right) < 400, 'Rechercher dans la moitié droite de la barre');
});

test('barre haute à 1440 px sur une fiche : « Base de connaissance » entier (200 px max), Rechercher à droite', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await antor.goto(fiche);
  await attendre(antor);
  const m = await mesurerBarre(antor);
  assert.equal(m.sep, '/');
  assert.ok(m.icone);
  assert.match(m.libelle.texte, /Base de connaissance/);
  assert.ok(m.libelle.sw <= m.libelle.cw, `nom coupé : ${JSON.stringify(m.libelle)}`);
  assert.ok(m.nom.width <= 200.5, `nom ≤ 200 px : ${m.nom.width}`);
  assert.ok(m.recherche.left > m.nom.right, 'Rechercher après le nom');
});

test('barre haute à 390 px : ni « / » ni espaceur, le nom de l’outil garde sa place', opts, async () => {
  await antor.setViewportSize({ width: 390, height: 800 });
  await antor.goto(`${racine(antor)}/cartes`);
  await attendre(antor);
  const vu = await antor.evaluate(() => ({
    sep: getComputedStyle(document.querySelector('.haute-doc .sep-outil')!).display,
    esp: getComputedStyle(document.querySelector('.haute-doc .espaceur-haute')!).display,
    nom: document.querySelector('.haute-doc .nom-outil')!.getBoundingClientRect().width,
    deborde: document.documentElement.scrollWidth > window.innerWidth,
  }));
  assert.equal(vu.sep, 'none');
  assert.equal(vu.esp, 'none');
  assert.ok(vu.nom > 0);
  assert.equal(vu.deborde, false);
});
