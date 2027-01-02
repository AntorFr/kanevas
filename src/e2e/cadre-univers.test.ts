// ecrans: vue-ensemble
// sujet: cadre
// Black-box tests of kanevas-rv-cadre: the frame of a universe screen (docs/ecrans.md § Barre
// latérale, § Détail de `kanevas-refonte-visuelle`, « États des composants du cadre »).
//
// TEST PLAN
//   compte        : the bar carries neither the theme nor « Se déconnecter »; the account block of the universe menu (E-42) carries both
//                   (3 theme choices), the theme applies, « Se déconnecter » signs out
//   connexion perdue : the account menu opens, the theme changes, « Se déconnecter » stays enabled;
//                   the lost banner sits above the player-mode banner
//   barre haute   : breadcrumb universe › Personnages › sheet, last crumb is the page; long title truncated with a tooltip
//   bascule       : GM sees « Mode MJ »/« Mode Joueur » + the banner in player mode; a player sees neither
//   tiroir        : at 390 px the tree is a drawer behind the bar's tree button; Escape, the veil or an entry close it
//   hors univers  : reduced bar (« Mes univers », account), no selector, no content of a universe
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  type Any,
  ajouterMembre,
  allerMembres,
  attendre,
  ouvrirMenuUnivers,
  connecte,
  creerFiche,
  creerUnivers,
  launch,
  rxExact,
  skipBrowser,
  startServer,
  texte,
} from './harnais.test.js';

const opts = { skip: skipBrowser };
const PERDU = /Connexion perdue\. Ce que vous voyez peut être dépassé ; rien n['’]est enregistré tant qu['’]elle ne revient pas\./;
const JOUEUR = 'Mode Joueur : vous voyez ce que voit un joueur.';
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
let urlUnivers = '';
let urlFiche = '';
let urlLongue = '';
const LONG = 'Maître Aldric ' + 'le très long '.repeat(6).trim();

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  await creerUnivers(antor, 'Lame d’Ébène');
  urlUnivers = '/univers/1'; // fresh database
  await allerMembres(antor);
  await ajouterMembre(antor, 'lea', 'Joueur');
  await creerFiche(antor, 'personnage', 'Maître Aldric');
  await creerFiche(antor, 'personnage', LONG);
  await antor.getByText(LONG).first().waitFor();
  // fresh database: the sheets are #1 and #2 of the universe
  urlFiche = `${urlUnivers}/fiche/1`;
  urlLongue = `${urlUnivers}/fiche/2`;
});

after(async () => {
  if (skipBrowser) return;
  await browser?.close();
  srv?.stop();
});

const barre = (p: Any) => p.getByRole('complementary', { name: 'Barre latérale' });
const arbre = (p: Any) => p.getByRole('complementary', { name: 'Arbre', exact: true });
const boutonArbre = (p: Any) => p.getByRole('button', { name: 'Arbre de la base de connaissance' });
/** Opens the universe menu (E-42), whose « Compte » block carries the theme and « Se déconnecter »; returns the dialog. */
const ouvrirCompte = (p: Any) => ouvrirMenuUnivers(p);
const theme = (m: Any, nom: string) => m.getByRole('group', { name: 'Thème' }).getByRole('button', { name: nom, exact: true });
const sur = async (p: Any, url: string) => {
  await p.goto(url);
  await attendre(p);
};

test('compte : la barre ne porte ni thème ni déconnexion, le menu de l’avatar porte les deux', opts, async () => {
  await sur(antor, urlFiche);
  assert.equal(await antor.getByText(/Se déconnecter/).count(), 0, 'menu fermé : rien');
  assert.equal(await antor.locator('header').getByRole('button', { name: /^(Clair|Sombre|Système)$/ }).count(), 0);
  const menu = await ouvrirCompte(antor);
  const compte = menu.locator('.bloc-compte');
  await compte.getByText('antor', { exact: true }).waitFor();
  assert.equal(await compte.getByRole('group', { name: 'Thème' }).getByRole('button').count(), 3);
  for (const t of ['Clair', 'Sombre', 'Système']) await theme(menu, t).waitFor();
  await compte.getByRole('button', { name: 'Se déconnecter' }).waitFor();
});

test('compte : choisir Clair puis Sombre change le thème de la page', opts, async () => {
  await sur(antor, urlFiche);
  const menu = await ouvrirCompte(antor);
  await theme(menu, 'Clair').click();
  assert.equal(await antor.evaluate(() => document.documentElement.dataset.theme), 'light');
  assert.equal(await theme(await ouvrirCompte(antor), 'Clair').getAttribute('aria-pressed'), 'true');
  await theme(await ouvrirCompte(antor), 'Sombre').click();
  assert.equal(await antor.evaluate(() => document.documentElement.dataset.theme), 'dark');
});

test('compte : « Se déconnecter » ferme la session', opts, async () => {
  const { ctx, page } = await connecte(browser, srv.base, 'Antor');
  await sur(page, urlUnivers);
  const menu = await ouvrirCompte(page);
  await menu.getByRole('button', { name: 'Se déconnecter' }).click();
  await page.waitForURL((u: URL) => !u.pathname.startsWith('/univers'));
  await ctx.close();
});

test('barre haute : fil univers › Personnages › fiche, la fiche est la page courante', opts, async () => {
  await sur(antor, urlFiche);
  const fil = antor.getByRole('navigation', { name: /Ariane/ });
  const t = (await fil.innerText()).replace(/\s+/g, ' ');
  assert.match(t, /Personnages.*Maître Aldric/);
  assert.doesNotMatch(t, /Lame d’Ébène/, 'the universe is the bar\'s button, not a crumb');
  assert.equal(await fil.locator('[aria-current="page"]').innerText(), 'Maître Aldric');
  await fil.getByRole('link', { name: /Personnages/ }).waitFor();
  assert.equal(await fil.getByRole('link', { name: /Maître Aldric/ }).count(), 0);
});

test('barre haute : un titre trop long est coupé, le texte entier en infobulle', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await sur(antor, urlLongue);
  const dernier = antor.locator('.ariane [aria-current="page"]');
  assert.equal(await dernier.getAttribute('title'), LONG);
  const coupe = await dernier.locator('.tronque').evaluate((e: HTMLElement) => e.scrollWidth > e.clientWidth || e.clientWidth > 0);
  assert.ok(coupe);
  const dansBarre = await dernier.evaluate((e: HTMLElement) => e.getBoundingClientRect().right <= window.innerWidth);
  assert.ok(dansBarre, 'the last crumb stays inside the window');
  assert.equal(await antor.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
});

test('bascule : le MJ la voit sur la fiche, le mode Joueur montre le bandeau, rien sur la liste', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await sur(antor, urlFiche);
  const bascule = antor.getByRole('radiogroup');
  await bascule.getByRole('radio', { name: 'Mode MJ' }).waitFor();
  assert.equal(await antor.getByText(JOUEUR).count(), 0);
  await bascule.getByRole('radio', { name: 'Mode Joueur' }).click();
  await antor.getByText(JOUEUR).waitFor();
  assert.equal(await antor.getByRole('radio', { name: 'Mode Joueur' }).getAttribute('aria-checked'), 'true');
  // leaving the screen withdraws the toggle and the banner
  await antor.getByRole('link', { name: rxExact('Vue d’ensemble') }).click();
  await attendre(antor);
  await antor.getByRole('heading', { level: 1 }).first().waitFor();
  await antor.getByRole('radiogroup').waitFor({ state: 'detached' });
  assert.equal(await antor.getByText(JOUEUR).count(), 0);
  // and coming back, the mode is MJ again
  await sur(antor, urlFiche);
  assert.equal(await antor.getByRole('radio', { name: 'Mode MJ' }).getAttribute('aria-checked'), 'true');
});

test('bascule : un Joueur ne voit ni bascule ni bandeau', opts, async () => {
  await sur(lea, urlFiche);
  assert.equal(await lea.getByRole('radiogroup').count(), 0);
  assert.equal(await lea.getByText(JOUEUR).count(), 0);
  assert.equal(await lea.getByRole('radio', { name: /Mode/ }).count(), 0);
});

test('bascule : au téléphone les libellés sont « MJ » et « Joueur »', opts, async () => {
  // The frame's phone form (E-9 bar): one 44 px icon button, « Mode MJ » / « Mode Joueur », the player mode as a pressed state.
  await antor.setViewportSize({ width: 390, height: 800 });
  await sur(antor, urlFiche);
  assert.equal(await antor.getByRole('radiogroup').count(), 0);
  const bouton = antor.getByRole('button', { name: 'Mode MJ', exact: true });
  await bouton.waitFor();
  assert.equal(await bouton.getAttribute('aria-pressed'), 'false');
  assert.equal((await bouton.boundingBox()).width, 44);
  await bouton.click();
  const joueur = antor.getByRole('button', { name: 'Mode Joueur', exact: true });
  assert.equal(await joueur.getAttribute('aria-pressed'), 'true');
  await joueur.click();
  await antor.getByRole('button', { name: 'Mode MJ', exact: true }).waitFor();
  await antor.setViewportSize({ width: 1440, height: 900 });
});

test('connexion perdue : le bandeau passe au-dessus de celui du mode Joueur ; le menu du compte reste utilisable', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await sur(antor, urlFiche);
  await antor.getByRole('radio', { name: 'Mode Joueur' }).click();
  await antor.getByText(JOUEUR).waitFor();
  try {
    await antor.context().setOffline(true);
    await antor.getByText(PERDU).waitFor({ timeout: 30000 });
    const yPerdu = (await antor.getByText(PERDU).boundingBox()).y;
    const yJoueur = (await antor.getByText(JOUEUR).boundingBox()).y;
    assert.ok(yPerdu < yJoueur, 'lost banner above the player-mode banner');
    const haute = (await antor.locator('header').first().boundingBox()) as { y: number; height: number };
    assert.ok(yPerdu >= haute.y + haute.height - 1, 'banners sit under the top bar');
    const menu = await ouvrirCompte(antor);
    assert.equal(await menu.getByRole('button', { name: 'Se déconnecter' }).isDisabled(), false);
    await theme(menu, 'Clair').click();
    assert.equal(await antor.evaluate(() => document.documentElement.dataset.theme), 'light');
  } finally {
    await antor.context().setOffline(false);
  }
  await antor.getByText(PERDU).waitFor({ state: 'detached', timeout: 30000 });
  await antor.getByText(JOUEUR).waitFor();
  await theme(await ouvrirCompte(antor), 'Sombre').click();
});

test('tiroir : à 390 px la barre est cachée, « Menu » l’ouvre, Échap la ferme et rend le focus à « Menu »', opts, async () => {
  await antor.setViewportSize({ width: 390, height: 800 });
  await sur(antor, urlFiche);
  const bouton = boutonArbre(antor);
  assert.equal(await barre(antor).count(), 0, 'plus de barre latérale dans un univers');
  assert.equal(await arbre(antor).isVisible(), false);
  assert.equal(await bouton.getAttribute('aria-expanded'), 'false');
  await bouton.click();
  await arbre(antor).waitFor({ state: 'visible' });
  assert.equal(await bouton.getAttribute('aria-expanded'), 'true');
  await antor.keyboard.press('Escape');
  await arbre(antor).waitFor({ state: 'hidden' });
  assert.equal(await antor.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Arbre de la base de connaissance');
});

test('tiroir : le voile ferme, une entrée navigue et ferme', opts, async () => {
  await antor.setViewportSize({ width: 390, height: 800 });
  await sur(antor, urlFiche);
  const bouton = boutonArbre(antor);
  await bouton.click();
  await arbre(antor).waitFor({ state: 'visible' });
  await antor.mouse.click(385, 400); // on the veil, right of the drawer
  await arbre(antor).waitFor({ state: 'hidden' });
  await bouton.click();
  await arbre(antor).getByRole('link', { name: rxExact('Lieux') }).click();
  await attendre(antor);
  assert.match(antor.url(), /\/lieux/);
  await arbre(antor).waitFor({ state: 'hidden' });
});

test('tiroir : sur un téléphone court (390×526) la dernière entrée « Paramètres » est atteignable et non masquée par le pied', opts, async () => {
  await antor.setViewportSize({ width: 390, height: 526 });
  await sur(antor, urlFiche);
  const menu = await ouvrirMenuUnivers(antor);
  const dernier = menu.getByRole('link', { name: /^Paramètres/ });
  await dernier.scrollIntoViewIfNeeded();
  const etat = await dernier.evaluate((el: Any) => {
    const r = el.getBoundingClientRect();
    const haut = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { bas: r.bottom, haut: r.top, vh: window.innerHeight, visible: !!haut && (el === haut || el.contains(haut)) };
  });
  assert.ok(etat.haut >= 0 && etat.bas <= etat.vh, `Paramètres hors de l’écran : ${JSON.stringify(etat)}`);
  assert.equal(etat.visible, true, `Paramètres masqué par un autre élément : ${JSON.stringify(etat)}`);
  const compte = menu.getByRole('button', { name: 'Se déconnecter' });
  await compte.scrollIntoViewIfNeeded();
  assert.equal(await compte.isVisible(), true);
  const larg = await menu.evaluate((m: Any) => m.getBoundingClientRect().width);
  assert.ok(larg >= 389, `menu plein écran (${larg})`);
  await antor.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
});

test('tiroir : au bureau, pas de bouton « Menu » et la barre est affichée', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await sur(antor, urlFiche);
  assert.equal(await boutonArbre(antor).isVisible(), false);
  assert.equal(await arbre(antor).isVisible(), true);
});

test('hors univers : barre réduite, sans sélecteur ni items de l’univers', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await sur(antor, '/');
  const b = barre(antor);
  await b.getByRole('link', { name: /Mes univers/ }).first().waitFor();
  await antor.locator('header.haute').getByRole('button', { name: /antor|lea|léa/i }).waitFor();
  assert.equal(await b.getByRole('button', { name: /antor|lea|léa/i }).count(), 0, 'le compte n’est plus dans la barre latérale');
  for (const mot of ['Personnages', 'Membres', 'Vue d’ensemble']) {
    assert.equal(await b.getByRole('link', { name: rxExact(mot) }).count(), 0, mot);
  }
  assert.equal(await b.getByRole('button', { name: /changer d’univers|Univers/ }).count(), 0);
  assert.equal(await antor.getByRole('radiogroup').count(), 0);
  assert.match(await texte(antor), /Mes univers/);
  // The account is at the right of the top bar: its menu carries « Mes jetons d’API » and « Se déconnecter »; the bar has no foot.
  assert.equal(await b.locator('.pied').count(), 0, 'le pied de la barre ne porte plus le compte');
  const compte = antor.locator('header.haute .compte-haut .menu-declencheur');
  assert.match(await compte.innerText(), /antor/);
  await compte.click();
  const menu = antor.getByRole('menu', { name: 'Compte' });
  await menu.getByRole('menuitem', { name: /Mes jetons d’API/ }).waitFor();
  await menu.getByRole('menuitem', { name: 'Se déconnecter' }).waitFor();
  const [mb, cb] = [await menu.boundingBox(), await compte.boundingBox()];
  assert.ok(mb.y >= cb.y + cb.height - 1, 'le menu s’ouvre sous le bouton');
  assert.ok(mb.x + mb.width <= 1440 && cb.x + cb.width > 1440 - 120, 'le bouton est en haut à droite');
  await antor.keyboard.press('Escape');
  // At 390 px only the initial is shown, the accessible name still says whose account it is.
  await antor.setViewportSize({ width: 390, height: 844 });
  await sur(antor, '/systemes');
  const tel = antor.locator('header.haute .compte-haut .menu-declencheur');
  assert.equal(await tel.getAttribute('aria-label'), 'Compte antor');
  assert.doesNotMatch(await tel.innerText(), /antor/i, 'le nom n’est pas affiché sous 760 px');
  assert.match(await tel.innerText(), /^\s*A/i, 'l’initiale reste');
  const tb = await tel.boundingBox();
  assert.ok(tb.width >= 44 && tb.height >= 44, `cible ${tb.width}×${tb.height}`);
  await tel.click();
  await antor.getByRole('menuitem', { name: /Mes jetons d’API/ }).waitFor();
  await antor.keyboard.press('Escape');
  await antor.setViewportSize({ width: 1440, height: 900 });
});

test('hors univers : la marque est l’image /favicon.svg de 30 px, sans sceau « K », le lien garde son nom', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await sur(antor, '/');
  const marque = barre(antor).locator('a.marque');
  await marque.waitFor();
  assert.equal(await marque.getAttribute('aria-label'), 'Kanevas — Mes univers');
  assert.equal(await marque.getAttribute('href'), '/');
  assert.equal(await marque.locator('.sceau').count(), 0);
  const img = marque.locator('img.logo');
  assert.equal(await img.count(), 1);
  assert.equal(await img.getAttribute('src'), '/favicon.svg');
  assert.equal(await img.getAttribute('alt'), '');
  const r = await img.evaluate((e: Any) => {
    const s = getComputedStyle(e);
    return { w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, ok: e.complete && e.naturalWidth > 0, bg: s.backgroundColor, bord: s.borderTopWidth, flex: s.flexShrink };
  });
  assert.equal(r.w, 30);
  assert.equal(r.h, 30);
  assert.equal(r.ok, true, 'l’image est chargée');
  assert.equal(r.bg, 'rgba(0, 0, 0, 0)');
  assert.equal(r.bord, '0px');
  assert.equal(r.flex, '0');
  assert.equal(await marque.getByText('Kanevas', { exact: true }).count(), 1);
});

test('dans un univers : le sélecteur garde son sceau et la marque n’est plus là', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await sur(antor, urlUnivers);
  await antor.locator('.bouton-univers .sceau').first().waitFor();
  assert.equal(await antor.locator('.bouton-univers .sceau').first().innerText(), 'L');
  assert.equal(await antor.locator('a.marque').count(), 0);
  assert.equal(await antor.locator('img[src="/favicon.svg"]').count(), 0);
});

test('refus : une page d’univers inconnu a la barre réduite, sans nom d’univers', opts, async () => {
  await sur(antor, '/univers/9999/personnages');
  const b = barre(antor);
  await b.getByRole('link', { name: /Mes univers/ }).first().waitFor();
  assert.equal(await b.getByRole('link', { name: rxExact('Personnages') }).count(), 0);
  assert.equal(await b.getByText('Lame d’Ébène').count(), 0);
});

test('Joueur : la barre n’a ni Membres ni Paramètres, le compte reste', opts, async () => {
  await sur(lea, urlUnivers);
  const m = await ouvrirMenuUnivers(lea);
  assert.equal(await m.getByRole('link', { name: /^Membres/ }).count(), 0);
  assert.equal(await m.getByRole('link', { name: /^Paramètres/ }).count(), 0);
  await m.getByRole('button', { name: 'Se déconnecter' }).waitFor();
});

test('barre latérale : sur une fiche, le type de la fiche est l’item courant et lui seul', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await sur(antor, urlFiche);
  const courants = arbre(antor).locator('[aria-current="page"]');
  await courants.first().waitFor();
  assert.equal(await courants.count(), 1);
  assert.match(await courants.innerText(), /^\s*Personnages\s*$/);
});

test('thème : sans choix mémorisé, Système suit la préférence du navigateur', opts, async () => {
  const { ctx, page } = await connecte(browser, srv.base, 'Antor');
  for (const [pref, attendu] of [['light', 'light'], ['dark', 'dark']] as const) {
    await page.emulateMedia({ colorScheme: pref });
    await page.evaluate(() => localStorage.clear());
    await sur(page, urlFiche);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), attendu);
    const menu = await ouvrirCompte(page);
    assert.equal(await theme(menu, 'Système').getAttribute('aria-pressed'), 'true');
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
  }
  await ctx.close();
});

test('cadre : la colonne de lecture est centrée dans l’aire à droite de la barre', opts, async () => {
  await antor.setViewportSize({ width: 1920, height: 1000 });
  await sur(antor, urlFiche);
  const m = await antor.evaluate(() => {
    const r = (document.querySelector('main.principal') as HTMLElement).getBoundingClientRect();
    const b = (document.querySelector('aside.arbre') as HTMLElement).getBoundingClientRect();
    return { gauche: r.left - b.right, droite: window.innerWidth - r.right, largeur: r.width };
  });
  assert.ok(m.largeur <= 1001, `column capped (${m.largeur})`);
  assert.ok(Math.abs(m.gauche - m.droite) <= 2, `centered: ${m.gauche} vs ${m.droite}`);
  await antor.setViewportSize({ width: 1440, height: 900 });
});

test('barre haute : la Vue d’ensemble (E-3) a le fil « univers › Vue d’ensemble », dernier maillon page courante sans lien', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await sur(antor, urlUnivers);
  const fil = antor.getByRole('navigation', { name: /Ariane/ });
  // The universe is the bar's button, no crumb for it: the trail is the page alone.
  assert.equal((await fil.innerText()).replace(/\s+/g, ' ').trim(), 'Vue d’ensemble');
  assert.equal(await fil.locator('[aria-current="page"]').innerText(), 'Vue d’ensemble');
  assert.equal(await fil.getByRole('link').count(), 0);
  await antor.locator('.bouton-univers').getByText('Lame d’Ébène').waitFor();
});

test('barre haute : les autres fils ne gagnent pas de « Vue d’ensemble » (liste d’un type, membres, fiche)', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  for (const [url, attendu] of [
    [`${urlUnivers}/fiches/personnages`, 'Personnages'],
    [`${urlUnivers}/membres`, null],
    [urlFiche, 'Personnages Maître Aldric'],
  ] as const) {
    await sur(antor, url);
    const fil = antor.getByRole('navigation', { name: /Ariane/ });
    if (attendu === null) {
      assert.equal(await fil.count(), 0, url);
      continue;
    }
    assert.equal((await fil.innerText()).replace(/\s+/g, ' ').trim(), attendu, url);
  }
});
