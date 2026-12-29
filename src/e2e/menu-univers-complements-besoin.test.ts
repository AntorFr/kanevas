// ecrans: vue-ensemble
// Black-box complements on the universe menu E-42 and the documents frame (feature kanevas-navigation-univers-menu),
// written from docs/systemes/socle/navigation-menu.md (B-158, B-159, B-162, E-42, P-43 failure path), not from the code.
//
// TEST PLAN
//   B-158 / B-159 layout : from 760 px, the tools on the left, each with its sentence; the rare functions on the right, a name only
//   B-159 bord           : an account that is a GM nowhere: the instance block is « Systèmes » with « Systèmes de jeu » alone
//   B-158 / B-159 / P-43 : the image library enabled enters « Pour l'univers »; a tool disabled meanwhile leaves the menu, its address is « Page introuvable. »
//   E-42 changer         : « Changer d'univers » lists the universes, the current one marked, « Mes univers » last; choosing one leads there, menu closed
//   E-42 behaviour       : the focus goes to the current line at opening; choosing a line, or a click outside, closes and gives the focus back to the button
//   B-172 / tree drawer  : focus goes in; back to the tree button after Escape and after the veil
//   B-162                : the tool's name in the bar leads to its line; « Médiathèque », « Membres », « Paramètres » have no tree
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { type Any, attendre, connecte, launch, ouvrirMenuUnivers, skipBrowser, startServer } from './harnais.test.js';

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
