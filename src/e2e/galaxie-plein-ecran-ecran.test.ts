// ecrans: outil
// The galaxy map fills the window, goes full screen and zooms from the known zone to one hexagon
// (kanevas-carte-rendu-plein-ecran-galaxie: E-21, P-28, B-120, CS-27, CG-5, CS-31, AD-pleinecran-1 and 2). Written from the exit criterion.
// Real server in stub mode (Port-Sel (0,0), Vael (7,0), Hesper (1,5), « Station fantôme » secret), real SQLite, real Chromium.
// The native full screen is simulated (headless Chromium has no screen to take): `requestFullscreen` sets `document.fullscreenElement`;
// a browser that refuses it is simulated by a rejected promise. The pure rules (bounds, states) are proved in
// `frontend/src/ui/*.test.ts` and `carte-rendu-pures.test.ts`; the screen keeps what is seen. Screenshots go to /tmp.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, connecteEdition, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-galaxie-plein-ecran';
mkdirSync(SHOTS, { recursive: true });
const R3 = Math.sqrt(3);

const NATIF = `(() => {
  let el = null;
  Object.defineProperty(document, 'fullscreenElement', { get: () => el, configurable: true });
  Object.defineProperty(document, 'fullscreenEnabled', { get: () => true, configurable: true });
  Element.prototype.requestFullscreen = function () { el = this; document.dispatchEvent(new Event('fullscreenchange')); return Promise.resolve(); };
  document.exitFullscreen = function () { el = null; document.dispatchEvent(new Event('fullscreenchange')); return Promise.resolve(); };
})();`;
const REFUSE = `(() => {
  Object.defineProperty(document, 'fullscreenEnabled', { get: () => true, configurable: true });
  Element.prototype.requestFullscreen = function () { return Promise.reject(new TypeError('refused')); };
})();`;

describe('E-21 la carte de la galaxie remplit la fenêtre, passe en plein écran et zoome jusqu’à un hexagone', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let adresse = '';
  const systeme = (page: Any, nom: string) => page.locator(`g.gx-systeme[aria-label="${nom}"]`);
  const bouton = (page: Any, nom: string) => page.locator('.gx-carte').getByRole('button', { name: nom, exact: true });
  const panneau = (page: Any) => page.getByRole('complementary', { name: 'Système' });

  /** The address of « Galaxie d'essai » of a server (read by an account of the stub world). */
  const adresseDe = async (s: Server) => {
    const a = await connecte(browser, s.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    const E = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${E}/cartes`)).json()) as Any;
    const ad = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse as string;
    await a.ctx.close();
    return ad;
  };
  const ouvre = async (compte: string, largeur: number, hauteur: number, avant = '', serveur: Server = srv, ad = adresse) => {
    const c = await connecteEdition(browser, serveur.base, compte);
    await c.page.setViewportSize({ width: largeur, height: hauteur });
    if (avant) await c.page.addInitScript(avant);
    await c.page.goto(ad);
    return c;
  };
  const attendreCarte = async (page: Any) => { await systeme(page, 'Vael').waitFor(); await page.getByText('Chargement de la carte…').waitFor({ state: 'detached' }); };
  const actif = (page: Any) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
  const inactif = async (page: Any, nom: string) => (await bouton(page, nom).getAttribute('aria-disabled')) === 'true';
  const boite = (page: Any, sel: string) => page.locator(sel).first().boundingBox();
  /** The hexagon radius on screen. carte-allure: the grid is on the canvas, so it is read from the hovered hexagon (an SVG path, `gx-case-survol`)
   * under the middle of the map, found by sweeping a few points of the map: its width is √3 radii. */
  const rayonHex = async (page: Any) => {
    const carte = await boite(page, 'svg.gx-svg');
    const chemin = page.locator('path.gx-case-survol');
    for (const [fx, fy] of [[0.5, 0.5], [0.45, 0.55], [0.55, 0.45], [0.4, 0.4], [0.6, 0.6], [0.5, 0.7], [0.5, 0.3]]) {
      await page.mouse.move(carte.x + carte.width * fx, carte.y + carte.height * fy, { steps: 3 });
      try { await chemin.waitFor({ state: 'attached', timeout: 600 }); return (await chemin.boundingBox()).width / Math.sqrt(3); } catch { /* an empty hexagon lights nothing: next point */ }
    }
    throw new Error('aucun hexagone survolé');
  };

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-gpe-')), 'k.db') });
    browser = await launch();
    adresse = await adresseDe(srv);
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  for (const [l, h] of [[1440, 900], [390, 844]] as const) {
    it(`${l} px : la carte remplit sa zone sous l’en-tête jusqu’au bas de la fenêtre, sans défilement horizontal, avec « Plein écran », le zoom et « Recentrer » dans une seule colonne`, async () => {
      const { page, ctx } = await ouvre('Léa', l, h);
      await attendreCarte(page);
      const carte = await boite(page, '.gx-carte');
      const entete = await boite(page, '.gx-entete');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'aucun défilement horizontal');
      assert.ok(Math.abs(carte.width - entete.width) <= 2 && carte.x <= entete.x + 1, `la carte prend toute la largeur de la zone (${carte.width} / ${entete.width})`);
      assert.ok(Math.abs(carte.y + carte.height - h) <= 2, `le bas de la carte est le bas de la fenêtre (${carte.y + carte.height} / ${h})`);
      assert.ok(carte.height >= 320, `hauteur d’au moins 320 px (${carte.height})`);
      const colonne = await page.locator('.gx-carte .cc-colonne').count();
      assert.equal(colonne, 1, 'une seule colonne de commandes');
      assert.deepEqual(
        await page.locator('.gx-carte .cc-colonne button').evaluateAll((bs: Element[]) => bs.map((b) => b.getAttribute('aria-label'))),
        ['Zoom avant', 'Zoom arrière', 'Recentrer', 'Plein écran'],
      );
      assert.equal(await page.locator('.gx-colonne, .gx-zoom').count(), 0, 'plus de colonne de 320 px ni de colonne de zoom à part');
      for (const b of await page.locator('.gx-carte .cc-colonne button').all()) {
        const x = await b.boundingBox();
        // carte-allure: floating controls are compact boxes with a mouse; 44 px targets only on a phone (width <= 560 px)
        if (l <= 560) assert.ok(x.width >= 44 && x.height >= 44, 'cibles de 44 px');
        assert.ok(x.x >= carte.x && x.x + x.width <= carte.x + carte.width, 'dans le cadre de la carte');
      }
      // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
      await page.screenshot({ path: `${SHOTS}/${l}-page.png`, fullPage: false });
      await ctx.close();
    });
  }

  it('API refusée (simulée) : « Plein écran » donne la pleine fenêtre par mise en page ; Échap rend la page à son défilement et le focus à « Plein écran »', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900, REFUSE);
    await attendreCarte(page);
    await page.evaluate(() => window.scrollTo(0, 120));
    const avant = await page.evaluate(() => window.scrollY);
    assert.ok(avant > 0, `la page défile (${avant})`);
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').waitFor();
    assert.equal(await bouton(page, 'Quitter le plein écran').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.evaluate(() => document.body.classList.contains('plein-fenetre')), true);
    const plein = await boite(page, '.gx-carte');
    for (const n of ['Zoom avant', 'Zoom arrière', 'Recentrer']) assert.equal(await bouton(page, n).isVisible(), true, `${n} reste sur la carte`);
    await page.screenshot({ path: `${SHOTS}/1440-plein-fenetre.png` });
    const couvre = await page.evaluate(() => { const e = document.elementFromPoint(700, 880); return e !== null && e.closest('.gx-carte') !== null; });
    await page.keyboard.press('Escape');
    await bouton(page, 'Plein écran').waitFor();
    assert.equal(await page.evaluate(() => document.body.classList.contains('plein-fenetre')), false);
    assert.equal(await page.evaluate(() => window.scrollY), avant, 'la page est à son défilement d’avant');
    assert.equal(await actif(page), 'Plein écran', 'le focus est sur « Plein écran »');
    // the button leaves it too
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').click();
    await bouton(page, 'Plein écran').waitFor();
    assert.equal(await page.evaluate(() => window.scrollY), avant);
    assert.deepEqual(plein, { x: 0, y: 0, width: 1440, height: 900 }, 'le conteneur prend toute la fenêtre');
    assert.equal(couvre, true, 'rien de la page (menu, en-tête) ne reste visible sous la carte, jusqu’au bas de la fenêtre');
    await ctx.close();
  });

  it('plein écran natif (simulé) : le conteneur est l’élément plein écran ; Échap et le bouton rendent la page à son défilement', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900, NATIF);
    await attendreCarte(page);
    await page.evaluate(() => window.scrollTo(0, 100));
    const avant = await page.evaluate(() => window.scrollY);
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').waitFor();
    assert.equal(await page.evaluate(() => document.fullscreenElement?.classList.contains('gx-carte') ?? false), true, 'le conteneur de la carte est l’élément plein écran');
    await page.keyboard.press('Escape');
    await bouton(page, 'Plein écran').waitFor();
    assert.equal(await page.evaluate(() => document.fullscreenElement), null);
    assert.equal(await page.evaluate(() => window.scrollY), avant);
    assert.equal(await actif(page), 'Plein écran');
    // the browser's own exit (its own key, a gesture) puts the page back too
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').waitFor();
    await page.evaluate(() => document.exitFullscreen());
    await bouton(page, 'Plein écran').waitFor();
    assert.equal(await page.evaluate(() => window.scrollY), avant);
    await ctx.close();
  });

  for (const [nom, avant] of [['natif simulé', NATIF], ['mise en page', REFUSE]] as const) {
    it(`${nom} : Échap avec un panneau ouvert ferme le panneau d’abord (focus rendu à son déclencheur), un second Échap sort du plein écran`, async () => {
      const { page, ctx } = await ouvre('Léa', 1440, 900, avant);
      await attendreCarte(page);
      await bouton(page, 'Plein écran').click();
      await bouton(page, 'Quitter le plein écran').waitFor();
      await systeme(page, 'Vael').locator('.gx-point').click();
      await panneau(page).getByRole('heading', { name: 'Vael' }).waitFor();
      const dans = await page.evaluate(() => document.querySelector('aside.panneau-lateral')!.closest('.gx-carte') !== null);
      assert.equal(dans, true, 'le panneau est dans le conteneur de la carte');
      await page.screenshot({ path: `${SHOTS}/1440-plein-panneau-${nom === 'mise en page' ? 'fenetre' : 'natif'}.png` });
      await page.keyboard.press('Escape');
      await panneau(page).waitFor({ state: 'detached' });
      await bouton(page, 'Quitter le plein écran').waitFor();
      assert.equal(await actif(page), 'Vael', 'le focus revient au système qui avait ouvert le panneau');
      await page.keyboard.press('Escape');
      await bouton(page, 'Plein écran').waitFor();
      assert.equal(await actif(page), 'Plein écran');
      await ctx.close();
    });
  }

  it('dans la page, Échap ferme le panneau sans rien d’autre', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900);
    await attendreCarte(page);
    await systeme(page, 'Vael').locator('.gx-point').click();
    await panneau(page).waitFor();
    await page.keyboard.press('Escape');
    await panneau(page).waitFor({ state: 'detached' });
    await bouton(page, 'Plein écran').waitFor();
    await ctx.close();
  });

  for (const [l, h] of [[1440, 900], [390, 844]] as const) {
    it(`${l} px : ouvrir le panneau d’un système ne change ni la largeur de la carte ni sa vue ; à 390 px c’est une feuille au bas de la carte`, async () => {
      const { page, ctx } = await ouvre('Léa', l, h);
      await attendreCarte(page);
      // positions in the container: the page itself may scroll when a system is pressed
      const lire = async () => {
        const [carte, port, vael] = await Promise.all([boite(page, '.gx-carte'), systeme(page, 'Port-Sel').locator('.gx-zone-touche').boundingBox(), systeme(page, 'Vael').locator('.gx-zone-touche').boundingBox()]);
        return { largeur: carte.width, hauteur: carte.height, port: { x: port.x - carte.x, y: port.y - carte.y, w: port.width }, vael: { x: vael.x - carte.x, y: vael.y - carte.y, w: vael.width } };
      };
      const avant = await lire();
      // Hesper is under neither the panel nor a control at both widths
      await systeme(page, 'Hesper').locator('.gx-point').click();
      await panneau(page).getByRole('heading', { name: 'Hesper' }).waitFor();
      const apres = await lire();
      assert.equal(apres.largeur, avant.largeur, 'la carte garde sa largeur');
      assert.equal(apres.hauteur, avant.hauteur, 'la carte garde sa hauteur');
      assert.deepEqual(apres.port, avant.port, 'la vue ne bouge pas (Port-Sel)');
      assert.deepEqual(apres.vael, avant.vael, 'la vue ne bouge pas (Vael)');
      const f = await panneau(page).boundingBox();
      const c = await boite(page, '.gx-carte');
      assert.ok(f.x >= c.x && f.x + f.width <= c.x + c.width + 1 && f.y >= c.y && f.y + f.height <= c.y + c.height + 1, 'le panneau flotte dans le conteneur');
      if (l === 390) {
        assert.ok(f.y + f.height >= c.y + c.height - 16, 'à 390 px la feuille est au bas de la carte');
        assert.ok(f.height <= c.height * 0.55 + 1, 'la feuille prend 55 % au plus');
      } else {
        assert.ok(f.width <= 361 && f.x >= c.x + c.width / 2, 'à 1440 px le panneau de 360 px est à droite');
        const col = await boite(page, '.gx-carte .cc-colonne');
        assert.ok(f.x + f.width <= col.x, 'le panneau ne couvre pas la colonne de commandes en haut à droite');
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'aucun défilement horizontal');
      await page.screenshot({ path: `${SHOTS}/${l}-panneau.png`, fullPage: false });
      await panneau(page).getByRole('button', { name: 'Fermer' }).click();
      await panneau(page).waitFor({ state: 'detached' });
      await ctx.close();
    });
  }

  it('le zoom avant va jusqu’à sa borne haute : « + » devient inactif et un hexagone tient dans la fenêtre ; « − » reste actif', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900);
    await attendreCarte(page);
    const r0 = await rayonHex(page);
    assert.equal(await inactif(page, 'Zoom avant'), false);
    for (let i = 0; i < 40 && !(await inactif(page, 'Zoom avant')); i++) await bouton(page, 'Zoom avant').click();
    assert.equal(await inactif(page, 'Zoom avant'), true, '« + » est inactif à la borne haute');
    assert.equal(await inactif(page, 'Zoom arrière'), false);
    const r = await rayonHex(page);
    const carte = await boite(page, '.gx-carte');
    const petit = Math.min(carte.width, carte.height);
    // carte-allure: the highest zoom is the reference's 3 (AD-pleinecran-1 amendment), no longer « one hexagon fills the window »: it grew, and a hexagon stays in the map
    assert.ok(r > r0 * 1.5, `le zoom a grandi (${r0} → ${r})`);
    assert.ok(2 * r <= petit, `un hexagone (2 × ${r}) tient dans la carte (${petit})`);
    await page.screenshot({ path: `${SHOTS}/1440-zoom-max.png` });
    await ctx.close();
  });

  it('sans rôle MJ aucune commande d’écriture, en plein écran comme dans la page ; le MJ en Mode Joueur de même', async () => {
    const lea = await ouvre('Léa', 1440, 900, REFUSE);
    await attendreCarte(lea.page);
    await bouton(lea.page, 'Plein écran').click();
    await bouton(lea.page, 'Quitter le plein écran').waitFor();
    await systeme(lea.page, 'Vael').click();
    await panneau(lea.page).waitFor();
    assert.equal(await lea.page.getByRole('button', { name: /Placer un système|Modifier|Retirer|Tracer une route|Dessiner une zone/ }).count(), 0, 'aucune commande d’écriture');
    await lea.ctx.close();
    const antor = await ouvre('Antor', 1440, 900, REFUSE);
    await attendreCarte(antor.page);
    await antor.page.getByRole('radio', { name: /Joueur/ }).click();
    await antor.page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
    await bouton(antor.page, 'Plein écran').click();
    await bouton(antor.page, 'Quitter le plein écran').waitFor();
    await systeme(antor.page, 'Vael').click();
    await panneau(antor.page).waitFor();
    assert.equal(await antor.page.getByRole('button', { name: /Placer un système|Modifier|Retirer|Tracer une route|Dessiner une zone/ }).count(), 0, 'Mode Joueur : aucune commande d’écriture');
    await antor.ctx.close();
  });

  it('un formulaire d’écriture ouvert est le panneau ancré (la colonne de 320 px n’existe plus) et garde son refus : Échap le ferme', async () => {
    const { page, ctx } = await ouvre('Antor', 1440, 900);
    await attendreCarte(page);
    await page.getByRole('button', { name: 'Placer un système' }).click();
    await page.getByText('Touchez un hexagone.').waitFor();
    await page.getByRole('button', { name: 'Zoom avant' }).click();
    // hexagon (1, 0), next to Port-Sel, read from the two systems
    const centre = async (nom: string) => { const b = await systeme(page, nom).locator('.gx-zone-touche').boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    const [p, v] = [await centre('Port-Sel'), await centre('Vael')];
    await page.mouse.click(p.x + ((v.x - p.x) / 7), p.y);
    const form = page.getByRole('region', { name: /Nouveau système|Promouvoir ce système/ });
    await form.waitFor();
    assert.equal(await page.evaluate(() => document.querySelector('section.gx-form')!.closest('aside.panneau-lateral.ancre')?.closest('.gx-carte') !== null), true, 'le formulaire est dans le panneau ancré de la carte');
    await form.getByLabel('Nom', { exact: true }).fill('x'.repeat(81));
    await form.getByRole('button', { name: 'Placer', exact: true }).click();
    await form.getByText('Erreur : 80 caractères au plus.').waitFor();
    await page.screenshot({ path: `${SHOTS}/1440-formulaire.png` });
    await page.keyboard.press('Escape');
    await form.waitFor({ state: 'detached' });
    await ctx.close();
  });

  for (const [nom, avant] of [['natif simulé', NATIF], ['mise en page', REFUSE]] as const) {
    it(`${nom} : une boîte de dialogue d’écriture ouverte en plein écran est visible au-dessus de la carte, prend le focus, et Échap la ferme avant de sortir du plein écran`, async () => {
      const { page, ctx } = await ouvre('Antor', 1440, 900, avant);
      await attendreCarte(page);
      await bouton(page, 'Plein écran').click();
      await bouton(page, 'Quitter le plein écran').waitFor();
      await systeme(page, 'Hesper').locator('.gx-point').click();
      await panneau(page).getByRole('button', { name: /Retirer/ }).click();
      const dlg = page.getByRole('alertdialog');
      await dlg.waitFor();
      assert.equal(await page.evaluate(() => document.querySelector('[role="alertdialog"]')!.closest('.gx-carte') !== null), true, 'la boîte est montée dans le conteneur plein écran');
      assert.equal(await page.evaluate(() => document.querySelector('[role="alertdialog"]')!.contains(document.activeElement)), true, 'la boîte a le focus');
      const b = await dlg.boundingBox();
      assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= 1440 && b.y + b.height <= 900 && b.width > 100, 'la boîte est dans la fenêtre');
      assert.equal(await page.evaluate(() => { const r = document.querySelector('[role="alertdialog"]')!.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e !== null && document.querySelector('[role="alertdialog"]')!.contains(e); }), true, 'la boîte est au-dessus des commandes et du panneau');
      await page.screenshot({ path: `${SHOTS}/1440-dialogue-${nom === 'mise en page' ? 'fenetre' : 'natif'}.png` });
      await page.keyboard.press('Escape');
      await dlg.waitFor({ state: 'detached' });
      await bouton(page, 'Quitter le plein écran').waitFor();
      await page.keyboard.press('Escape'); // the panel
      await panneau(page).waitFor({ state: 'detached' });
      await page.keyboard.press('Escape'); // the full screen
      await bouton(page, 'Plein écran').waitFor();
      await ctx.close();
    });
  }

  it('hors ligne : dans la page la carte n’ajoute aucune ligne ; en plein écran « Connexion perdue. » est sur la carte, en haut à gauche, jusqu’au retour', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900, REFUSE);
    await attendreCarte(page);
    await ctx.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await page.getByText('Connexion perdue.').first().waitFor();
    assert.equal(await page.locator('.gx-carte').getByText('Connexion perdue.').count(), 0, 'dans la page, la bannière du cadre parle seule');
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').waitFor();
    const ligne = page.locator('.gx-carte').getByText('Connexion perdue.');
    await ligne.waitFor();
    const [l, c] = [await ligne.boundingBox(), await boite(page, '.gx-carte')];
    assert.ok(l.x < c.x + c.width / 2 && l.y < c.y + c.height / 2, 'en haut à gauche');
    assert.ok(l.x >= 0 && l.y >= 0 && l.x + l.width <= 1440, 'visible dans la fenêtre');
    assert.equal(await page.evaluate(() => { const r = document.querySelector('.gx-perdue')!.getBoundingClientRect(); return document.elementFromPoint(r.x + 4, r.y + r.height / 2)?.closest('.gx-perdue') !== null; }), true, 'rien ne la couvre');
    await page.screenshot({ path: `${SHOTS}/1440-hors-ligne-plein.png` });
    await ctx.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await ligne.waitFor({ state: 'detached' });
    await ctx.close();
  });

  it('chargement : les commandes sont dessinées d’emblée, « Plein écran » disponible, puis la carte paraît', async () => {
    const c = await connecte(browser, srv.base, 'Léa');
    const page = c.page;
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.route(/\/blocs\?/, async (route: Any) => { await new Promise((ok) => setTimeout(ok, 3000)); await route.continue(); });
    await page.goto(adresse);
    await page.getByText('Chargement de la carte…').waitFor();
    assert.equal(await bouton(page, 'Plein écran').isVisible(), true);
    assert.equal(await inactif(page, 'Plein écran'), false, '« Plein écran » est disponible');
    for (const n of ['Zoom avant', 'Zoom arrière', 'Recentrer']) assert.equal(await bouton(page, n).isVisible(), true, `${n} est dessiné`);
    const etats = await Promise.all(['Zoom avant', 'Zoom arrière', 'Recentrer'].map((n) => inactif(page, n)));
    await page.screenshot({ path: `${SHOTS}/1440-chargement.png` });
    await attendreCarte(page);
    assert.deepEqual(etats, [true, true, true], '« + », « − » et « Recentrer » sont inactifs tant que la carte n’est pas lue');
    await c.ctx.close();
  });

  it('erreur : la carte qui ne se lit pas dit « Réessayer » sans « Plein écran » dans la page ; en plein écran le bouton « Quitter le plein écran » reste ; « Réessayer » relit', async () => {
    const c = await connecte(browser, srv.base, 'Léa');
    const page = c.page;
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(REFUSE);
    let panne = true;
    await page.route(/\/blocs\?/, async (route: Any) => { if (panne) await route.fulfill({ status: 500, body: '{}' }); else await route.continue(); });
    await page.goto(adresse);
    await page.getByRole('button', { name: 'Réessayer' }).waitFor();
    assert.equal(await page.getByRole('alert').count() > 0, true, 'l’erreur est dite');
    assert.equal(await bouton(page, 'Plein écran').count(), 0, 'pas de « Plein écran » en erreur dans la page');
    await page.screenshot({ path: `${SHOTS}/1440-erreur.png` });
    panne = false;
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await attendreCarte(page);
    assert.equal(await bouton(page, 'Plein écran').count(), 1, 'la carte relue a son « Plein écran »');
    // the error arrives while the map is already in full screen: the way out stays
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').waitFor();
    panne = true;
    const zone = await boite(page, 'svg.gx-svg');
    for (let i = 0; i < 10 && (await page.getByRole('button', { name: 'Réessayer' }).count()) === 0; i++) {
      // Each drag waits for the read it should start, not for a number of frames: a loaded machine starts it late, and
      // drags that outran it used to end the loop with no read left to fail.
      const lecture = page.waitForRequest(/\/blocs\?/, { timeout: 10000 }).catch(() => undefined);
      await page.mouse.move(zone.x + 200, zone.y + 300);
      await page.mouse.down();
      await page.mouse.move(zone.x + 900, zone.y + 300, { steps: 10 });
      await page.mouse.up();
      await lecture;
      await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    }
    await page.getByRole('button', { name: 'Réessayer' }).waitFor();
    assert.equal(await bouton(page, 'Quitter le plein écran').count(), 1, 'le bouton reste, la lectrice peut sortir');
    await bouton(page, 'Quitter le plein écran').click();
    await c.ctx.close();
  });

  describe('carte vide et contenu extrême', () => {
    let srvVide: Server;
    let adVide = '';
    let srvSeul: Server;
    let adSeul = '';
    const nomLong = 'Vael-' + 'abcdefghij'.repeat(7) + 'XYZWV'; // 80 characters, the most a name takes
    const notes = ('Un monde agricole et très long. ').repeat(70).slice(0, 2000);
    const preparer = async (extra: (db: Any) => void) => {
      const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-gpe-x-')), 'k.db');
      const s = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
      const ad = await adresseDe(s);
      const db = new Database(dbPath);
      try { db.pragma('foreign_keys = OFF'); extra(db); } finally { db.close(); }
      return { s, ad };
    };
    before(async () => {
      const v = await preparer((db) => {
        db.prepare('DELETE FROM swn_routes').run();
        db.prepare('DELETE FROM swn_zones').run();
        db.prepare('DELETE FROM swn_systemes').run();
        db.prepare('UPDATE swn_galaxies SET densite_defaut = 0').run();
      });
      srvVide = v.s; adVide = v.ad;
      const u = await preparer((db) => {
        db.prepare('DELETE FROM swn_routes').run();
        db.prepare('DELETE FROM swn_zones').run();
        db.prepare("DELETE FROM swn_systemes WHERE cle <> 'vael'").run();
        db.prepare("UPDATE swn_systemes SET nom = ?, notes = ?, secret = 0 WHERE cle = 'vael'").run(nomLong, notes);
        db.prepare('UPDATE swn_galaxies SET densite_defaut = 0').run();
      });
      srvSeul = u.s; adSeul = u.ad;
    }, { timeout: 240000 });
    after(() => { srvVide?.stop(); srvSeul?.stop(); });

    it('carte vide : « Le ciel est vide ici. », « + », « − » et « Recentrer » inactifs, « Plein écran » marche', async () => {
      const { page, ctx } = await ouvre('Léa', 1440, 900, REFUSE, srvVide, adVide);
      await page.getByText('Le ciel est vide ici.').waitFor();
      assert.equal(await inactif(page, 'Plein écran'), false);
      const etats = await Promise.all(['Zoom avant', 'Zoom arrière', 'Recentrer'].map((n) => inactif(page, n)));
      await page.screenshot({ path: `${SHOTS}/1440-vide.png` });
      await bouton(page, 'Plein écran').click();
      await bouton(page, 'Quitter le plein écran').waitFor();
      await page.keyboard.press('Escape');
      await bouton(page, 'Plein écran').waitFor();
      assert.deepEqual(etats, [true, true, true], '« + », « − » et « Recentrer » sont inactifs sur une carte vide');
      await ctx.close();
    });

    it('contenu extrême : un seul système, « + » et « − » inactifs ; son nom de 80 caractères est coupé sur la carte et entier dans le panneau, qui défile en lui-même à 390 px', async () => {
      const { page, ctx } = await ouvre('Léa', 390, 844, '', srvSeul, adSeul);
      const s = page.locator('g.gx-systeme').first();
      await s.waitFor();
      const point = s.locator('.gx-point'); // carte-allure: the name catches no pointer, the star is the target
      assert.equal(await page.locator('g.gx-systeme').count(), 1);
      const etats = await Promise.all(['Zoom avant', 'Zoom arrière'].map((n) => inactif(page, n)));
      const etiquette = (await s.locator('text').first().textContent()) as string;
      assert.ok([...etiquette].length <= 25 && [...etiquette].length < 80, `nom coupé sur la carte (${[...etiquette].length})`);
      await point.click();
      const aside = panneau(page);
      await aside.getByRole('heading', { name: nomLong }).waitFor();
      const m = await aside.evaluate((e: Element) => ({ h: e.getBoundingClientRect().height, defile: e.scrollHeight > e.clientHeight, ch: document.querySelector('.gx-carte')!.getBoundingClientRect().height }));
      assert.ok(m.h <= m.ch * 0.55 + 1, `la feuille reste à 55 % (${m.h} / ${m.ch})`);
      assert.equal(m.defile, true, 'le panneau défile en lui-même');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'aucun défilement horizontal');
      await page.screenshot({ path: `${SHOTS}/390-extreme.png` });
      assert.deepEqual(etats, [true, true], 'un seul système : le zoom minimal et le maximal coïncident, « + » et « − » sont inactifs');
      await ctx.close();
    });
  });
});
