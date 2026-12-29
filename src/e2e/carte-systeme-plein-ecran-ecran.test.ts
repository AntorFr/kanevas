// ecrans: cartes
// The map of a system fills the window, goes full screen and zooms from the whole to one body
// (kanevas-carte-rendu-plein-ecran-systeme: E-23, P-27, P-29, B-120, CS-27, CS-30, CS-31, AD-pleinecran-1 and 2). Written from the exit criterion.
// Real server in stub mode, real SQLite, real Chromium; the neutral fixture of AD-131 (a star and 11 planets, an empty system).
// The native full screen is simulated (headless Chromium has no screen to take) and a browser that refuses it too. The pure bounds are
// proved in `zoom-systeme-revue.test.ts`; the screen keeps what is seen. Screenshots go to /tmp, never into the workspace.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, connecteEdition, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-systeme-plein-ecran';
mkdirSync(SHOTS, { recursive: true });
const O = { q: 60, r: 61 };
const VIDE = { q: 62, r: 61 };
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
const ORBITES = [1, 2, 4, 5, 7, 8, 10, 12, 15, 18, 22];

describe('E-23 la carte d’un système remplit la fenêtre, passe en plein écran et zoome jusqu’au détail d’un astre', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const adr = (p = O) => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${p.q}/${p.r}`;
  const cadre = (page: Any) => page.locator('.conteneur-carte');
  // « Plein écran » is the last command of the frame's row (AD-cartes-rendu-5); the zoom column stays on the map.
  const bouton = (page: Any, nom: string) => (/plein écran/i.test(nom) ? page.locator('.commandes') : cadre(page)).getByRole('button', { name: nom, exact: true });
  const astre = (page: Any, cle: string) => page.locator(`.cs-corps[data-cle="${cle}"]`);
  const panneau = (page: Any) => page.getByRole('complementary', { name: 'Astre' });
  const actif = (page: Any) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
  const inactif = async (page: Any, nom: string) => (await bouton(page, nom).getAttribute('aria-disabled')) === 'true';
  const boite = (page: Any, sel: string) => page.locator(sel).first().boundingBox();
  const ouvre = async (compte: string, l: number, h: number, avant = '', p = O) => {
    const c = await connecteEdition(browser, srv.base, compte);
    await c.page.setViewportSize({ width: l, height: h });
    if (avant) await c.page.addInitScript(avant);
    await c.page.goto(adr(p));
    return c;
  };
  const attendreCarte = async (page: Any) => { await astre(page, 'p0').waitFor(); await page.getByText('Chargement du système…').waitFor({ state: 'detached' }); };
  /** The radius of a body on screen, from its sprite box. */
  const cote = async (page: Any, cle: string) => (await astre(page, cle).boundingBox()).width;

  before(async () => {
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-csp-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    await a.ctx.close();
    const db = new Database(dbPath);
    try {
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)");
      const centre = sys.run(gid, univers, 'csp-centre', 'Centre-plein', O.q, O.r).lastInsertRowid as number;
      sys.run(gid, univers, 'csp-vide', 'Vide-plein', VIDE.q, VIDE.r);
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(centre, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.3);
      ORBITES.forEach((o, i) => ast.run(centre, `p${i}`, 'planete', null, 0, 'tellurique', `Monde-${i}`, o, i + 1, 0.3));
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  for (const [l, h] of [[1440, 900], [390, 844]] as const) {
    it(`${l} px : la carte remplit sa zone jusqu’au bas de la fenêtre, sans défilement horizontal, avec une seule colonne « + », « − », « Recentrer », « Plein écran » et les cases`, async () => {
      const { page, ctx } = await ouvre('Léa', l, h);
      await attendreCarte(page);
      const carte = await boite(page, '.conteneur-carte');
      assert.equal(await page.locator('.gx-entete').count(), 0, 'plus d’en-tête');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'aucun défilement horizontal');
      assert.ok(Math.abs(carte.width - l) <= 2 && carte.x <= 1, `toute la largeur de la fenêtre (${carte.width} / ${l})`);
      assert.ok(Math.abs(carte.y + carte.height - h) <= 2, `le bas de la carte est le bas de la fenêtre (${carte.y + carte.height} / ${h})`);
      assert.equal(await page.locator('.conteneur-carte .cc-colonne').count(), 1);
      assert.deepEqual(
        await page.locator('.conteneur-carte .cc-colonne button').evaluateAll((bs: Element[]) => bs.map((b) => b.getAttribute('aria-label'))),
        ['Zoom avant', 'Zoom arrière', 'Recentrer'],
        '« Plein écran » a quitté la colonne',
      );
      if (l >= 760) assert.equal(await page.evaluate(() => document.querySelector('#assistant-bouton')?.previousElementSibling?.getAttribute('aria-label')), 'Plein écran');
      else {
        await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).click();
        assert.equal(await page.getByRole('menuitem', { name: 'Plein écran' }).count(), 1);
        await page.keyboard.press('Escape');
      }
      for (const b of await page.locator('.conteneur-carte .cc-colonne button').all()) {
        const x = await b.boundingBox();
        // 44 px on a phone; the night map's compact boxes with a fine pointer (charte, « The night map », carte-allure)
        if (l <= 560) assert.ok(x.width >= 44 && x.height >= 44, 'cibles de 44 px');
      }
      for (const n of ['orbites', 'heures']) assert.equal(await cadre(page).getByRole('checkbox', { name: n }).isVisible(), true, `la case « ${n} » est conservée`);
      assert.equal(await page.locator('.cs-zone, .cs-controles').count(), 0, 'plus de colonne ni de barre à part');
      // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
      await page.screenshot({ path: `${SHOTS}/${l}-page.png`, fullPage: false });
      await ctx.close();
    });
  }

  it('API refusée (simulée) : « Plein écran » donne la pleine fenêtre par mise en page ; Échap rend la page à son défilement, le focus à « Plein écran »', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900, REFUSE);
    await attendreCarte(page);
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').waitFor();
    assert.equal(await bouton(page, 'Quitter le plein écran').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.evaluate(() => document.body.classList.contains('plein-fenetre')), true);
    assert.deepEqual(await boite(page, '.conteneur-carte'), { x: 0, y: 0, width: 1440, height: 900 });
    await page.screenshot({ path: `${SHOTS}/1440-plein-fenetre.png` });
    await page.keyboard.press('Escape');
    await bouton(page, 'Plein écran').waitFor();
    assert.equal(await page.evaluate(() => document.body.classList.contains('plein-fenetre')), false);
    assert.equal(await actif(page), 'Plein écran');
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').click();
    await bouton(page, 'Plein écran').waitFor();
    await ctx.close();
  });

  it('plein écran natif (simulé) : le conteneur est l’élément plein écran ; Échap rend la page à son défilement, le focus à « Plein écran »', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900, NATIF);
    await attendreCarte(page);
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').waitFor();
    assert.equal(await page.evaluate(() => document.fullscreenElement?.classList.contains('cadre-surface') ?? false), true, 'la racine du cadre est l’élément plein écran (AD-cartes-rendu-5)');
    await page.keyboard.press('Escape');
    await bouton(page, 'Plein écran').waitFor();
    assert.equal(await page.evaluate(() => document.fullscreenElement), null);
    assert.equal(await actif(page), 'Plein écran');
    await ctx.close();
  });

  for (const [nom, avant] of [['natif simulé', NATIF], ['mise en page', REFUSE]] as const) {
    it(`${nom} : Échap avec un panneau ouvert ferme le panneau d’abord (focus rendu à l’astre), un second Échap sort du plein écran`, async () => {
      const { page, ctx } = await ouvre('Léa', 1440, 900, avant);
      await attendreCarte(page);
      await bouton(page, 'Plein écran').click();
      await bouton(page, 'Quitter le plein écran').waitFor();
      await astre(page, 'p3').click();
      await panneau(page).waitFor();
      assert.equal(await page.evaluate(() => document.querySelector('aside.panneau-lateral')!.closest('.conteneur-carte') !== null), true, 'le panneau est dans le conteneur');
      await page.screenshot({ path: `${SHOTS}/1440-plein-panneau-${nom === 'mise en page' ? 'fenetre' : 'natif'}.png` });
      await page.keyboard.press('Escape');
      await panneau(page).waitFor({ state: 'detached' });
      await bouton(page, 'Quitter le plein écran').waitFor();
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-cle')), 'p3', 'le focus revient à l’astre');
      await page.keyboard.press('Escape');
      await bouton(page, 'Plein écran').waitFor();
      assert.equal(await actif(page), 'Plein écran');
      await ctx.close();
    });
  }

  it('dans la page, Échap ferme le panneau sans rien d’autre', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900);
    await attendreCarte(page);
    await astre(page, 'p3').click();
    await panneau(page).waitFor();
    await page.keyboard.press('Escape');
    await panneau(page).waitFor({ state: 'detached' });
    await bouton(page, 'Plein écran').waitFor();
    await ctx.close();
  });

  for (const [l, h] of [[1440, 900], [390, 844]] as const) {
    it(`${l} px : ouvrir le panneau d’un astre ne change ni la largeur de la carte ni son zoom ; à 390 px c’est une feuille au bas de la carte`, async () => {
      const { page, ctx } = await ouvre('Léa', l, h);
      await attendreCarte(page);
      await bouton(page, 'Zoom avant').click();
      const lire = async () => {
        const [carte, a, b] = await Promise.all([boite(page, '.conteneur-carte'), astre(page, 'p0').boundingBox(), astre(page, 'p5').boundingBox()]);
        return { largeur: carte.width, hauteur: carte.height, a: { x: a.x - carte.x, y: a.y - carte.y, w: a.width }, b: { x: b.x - carte.x, y: b.y - carte.y, w: b.width } };
      };
      const avant = await lire();
      await astre(page, 'p0').click({ force: true });
      await panneau(page).waitFor();
      const apres = await lire();
      assert.deepEqual(apres, avant, 'largeur, hauteur et vue gardées (zoom compris)');
      const f = await panneau(page).boundingBox();
      const c = await boite(page, '.conteneur-carte');
      assert.ok(f.x >= c.x - 1 && f.x + f.width <= c.x + c.width + 1 && f.y >= c.y - 1 && f.y + f.height <= c.y + c.height + 1, 'le panneau flotte dans le conteneur');
      if (l === 390) assert.ok(f.y + f.height >= c.y + c.height - 16 && f.height <= c.height * 0.55 + 1, 'feuille au bas, 55 % au plus');
      else assert.ok(f.width <= 361 && f.x >= c.x + c.width / 2, 'panneau de 360 px à droite');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'aucun défilement horizontal');
      await page.screenshot({ path: `${SHOTS}/${l}-panneau.png`, fullPage: false });
      await ctx.close();
    });
  }

  it('le zoom va de 1 à la borne haute de la référence ; « Recentrer » revient au zoom 1 ; un astre grossit moins vite que la carte', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900);
    await attendreCarte(page);
    assert.equal(await inactif(page, 'Zoom arrière'), true, 'au zoom 1, « − » est inactif');
    assert.equal(await inactif(page, 'Zoom avant'), false);
    const r1 = await cote(page, 'p4');
    const g = async () => page.evaluate(() => { const o = [...document.querySelectorAll('circle.cs-orbite')].map((c) => Number(c.getAttribute('r'))).sort((a, b) => a - b); return o; });
    const rayons1 = await g();
    for (let i = 0; i < 60 && !(await inactif(page, 'Zoom avant')); i++) await bouton(page, 'Zoom avant').click();
    assert.equal(await inactif(page, 'Zoom avant'), true, '« + » inactif à la borne haute');
    assert.equal(await inactif(page, 'Zoom arrière'), false);
    const rayonsMax = await g();
    // carte-allure (AD-pleinecran-1 amended): the highest zoom is the reference camera's 6, and a body grows with the zoom, slower
    // than the map (AD-rendu-1 amended, `k^0.7`); the orbits follow the zoom the map announces.
    const zoomMax = await page.evaluate(() => (window as Any).__carteSysteme().zoom);
    const ratio = rayonsMax[rayonsMax.length - 1] / rayons1[rayons1.length - 1];
    assert.ok(ratio > 3, `le zoom a beaucoup grandi (×${ratio.toFixed(1)})`);
    assert.ok(Math.abs(ratio - zoomMax) <= 0.02 * zoomMax, `les orbites suivent le zoom (×${ratio.toFixed(2)} pour ${zoomMax.toFixed(2)})`);
    const rMax = await cote(page, 'p4');
    assert.ok(rMax > r1 && rMax / r1 < ratio, `un astre grossit moins vite que la carte (${r1} → ${rMax}, carte ×${ratio.toFixed(1)})`);
    await page.screenshot({ path: `${SHOTS}/1440-zoom-max.png` });
    await bouton(page, 'Recentrer').click();
    assert.deepEqual(await g(), rayons1, '« Recentrer » revient au zoom 1');
    assert.equal(await inactif(page, 'Zoom arrière'), true);
    await ctx.close();
  });

  it('la molette ne dépasse pas les bornes : jamais en dessous de l’ensemble', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900);
    await attendreCarte(page);
    const g = async () => page.evaluate(() => [...document.querySelectorAll('circle.cs-orbite')].map((c) => Number(c.getAttribute('r'))));
    const avant = await g();
    const z = await boite(page, '.cs-ciel');
    await page.mouse.move(z.x + z.width / 2, z.y + z.height / 2);
    for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 400);
    await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    assert.deepEqual(await g(), avant, 'dézoomer au zoom 1 ne change rien (plus de 0,5×)');
    await ctx.close();
  });

  it('sans rôle MJ aucune commande d’écriture dans le panneau, en plein écran comme dans la page', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900, REFUSE);
    await attendreCarte(page);
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').waitFor();
    await astre(page, 'p2').click();
    await panneau(page).waitFor();
    assert.equal(await page.getByRole('button', { name: /Retirer|Déplacer|Modifier/ }).count(), 0);
    await ctx.close();
  });

  for (const [nom, avant] of [['natif simulé', NATIF], ['mise en page', REFUSE]] as const) {
    it(`${nom} : la boîte de dialogue d’écriture ouverte en plein écran est visible au-dessus de la carte, prend le focus, et Échap la ferme avant de sortir du plein écran`, async () => {
      const { page, ctx } = await ouvre('Antor', 1440, 900, avant);
      await attendreCarte(page);
      await bouton(page, 'Plein écran').click();
      await bouton(page, 'Quitter le plein écran').waitFor();
      await astre(page, 'p3').click();
      await panneau(page).getByRole('button', { name: 'Retirer l’astre' }).click();
      const dlg = page.getByRole('alertdialog').or(page.getByRole('dialog'));
      await dlg.first().waitFor();
      assert.equal(await page.evaluate(() => (document.querySelector('[role="alertdialog"], [role="dialog"]'))!.closest('.conteneur-carte') !== null), true, 'montée dans le conteneur plein écran');
      assert.equal(await page.evaluate(() => document.querySelector('[role="alertdialog"], [role="dialog"]')!.contains(document.activeElement)), true, 'prend le focus');
      const visible = await page.evaluate(() => {
        const e = document.querySelector('[role="alertdialog"], [role="dialog"]')!; const r = e.getBoundingClientRect();
        const dessus = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { dedans: r.x >= 0 && r.y >= 0 && r.x + r.width <= innerWidth && r.y + r.height <= innerHeight && r.width > 100, dessus: dessus !== null && e.contains(dessus) };
      });
      assert.deepEqual(visible, { dedans: true, dessus: true }, 'visible, au-dessus des commandes et du panneau');
      await page.screenshot({ path: `${SHOTS}/1440-dialogue-${nom === 'mise en page' ? 'fenetre' : 'natif'}.png` });
      await page.keyboard.press('Escape');
      await dlg.first().waitFor({ state: 'detached' });
      assert.equal(await bouton(page, 'Quitter le plein écran').count(), 1, 'Échap n’a fermé que la boîte : le plein écran demeure');
      assert.equal(await page.locator('aside.panneau-lateral').count(), 1, 'Échap n’a pas fermé le panneau non plus');
      await page.keyboard.press('Escape');
      await panneau(page).waitFor({ state: 'detached' });
      assert.equal(await bouton(page, 'Quitter le plein écran').count(), 1, 'le panneau se ferme d’abord');
      await page.keyboard.press('Escape');
      await bouton(page, 'Plein écran').waitFor();
      await ctx.close();
    });
  }

  it('hors ligne : dans la page la carte n’ajoute aucune ligne ; en plein écran « Connexion perdue. » est sur la carte, en haut à gauche, jusqu’au retour', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900, REFUSE);
    await attendreCarte(page);
    await ctx.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    const ligne = page.locator('.bandeaux-surface').getByText('Connexion perdue.');
    await ligne.first().waitFor();
    assert.equal(await cadre(page).getByText('Connexion perdue.').count(), 0, 'dans la page, la bannière du cadre parle seule');
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').waitFor();
    // the frame's root is the full-screen element: its banner stays, the map says nothing of its own (AD-cartes-rendu-5)
    assert.equal(await ligne.count(), 1);
    assert.equal(await cadre(page).getByText('Connexion perdue.').count(), 0);
    assert.equal(await page.evaluate(() => { const r = document.querySelector('.bandeaux-surface')!.getBoundingClientRect(); return r.width > 0 && document.elementFromPoint(r.x + 4, r.y + r.height / 2)?.closest('.bandeaux-surface') !== null; }), true, 'rien ne la couvre');
    await page.screenshot({ path: `${SHOTS}/1440-hors-ligne-plein.png` });
    await ctx.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await ligne.waitFor({ state: 'detached' });
    await ctx.close();
  });

  it('chargement : la carte a ses commandes d’emblée, « + », « − » et « Recentrer » inactifs, puis le système paraît', async () => {
    const c = await connecte(browser, srv.base, 'Léa');
    const page = c.page;
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.route(/\/blocs\?|\/interieur\/|\.wasm(\?|$)/, async (route: Any) => { if (route.request().resourceType() === 'fetch' || route.request().resourceType() === 'xhr') await new Promise((ok) => setTimeout(ok, 2500)); await route.continue(); });
    await page.goto(adr());
    await cadre(page).waitFor();
    const attente = await page.getByText('Chargement du système…').count();
    const etats = await Promise.all(['Zoom avant', 'Zoom arrière', 'Recentrer'].map((n) => bouton(page, n).count().then((k) => (k === 0 ? 'absent' : inactif(page, n)))));
    await page.screenshot({ path: `${SHOTS}/1440-chargement.png` });
    await attendreCarte(page);
    if (attente > 0) assert.deepEqual(etats, [true, true, true]);
    await c.ctx.close();
  });

  it('carte vide : le système vide dit « Ce système est vide. » et garde sa carte, « + », « − » et « Recentrer » inactifs, « Plein écran » marche', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 900, REFUSE, VIDE);
    await page.getByText(/est vide|Rien à voir/).first().waitFor();
    await bouton(page, 'Plein écran').waitFor();
    const etats = await Promise.all(['Zoom avant', 'Zoom arrière', 'Recentrer'].map((n) => inactif(page, n)));
    await page.screenshot({ path: `${SHOTS}/1440-vide.png` });
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').waitFor();
    await page.keyboard.press('Escape');
    await bouton(page, 'Plein écran').waitFor();
    assert.deepEqual(etats, [true, true, true]);
    await ctx.close();
  });

  it('erreur : la carte qui ne se lit pas dit « Réessayer » sans « Plein écran » dans la page ; « Réessayer » relit', async () => {
    const c = await connecte(browser, srv.base, 'Léa');
    const page = c.page;
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(REFUSE);
    await page.addInitScript(`(() => { const o = WebAssembly.instantiateStreaming; const i = WebAssembly.instantiate;
      window.__panneWasm = true;
      WebAssembly.instantiateStreaming = function (...a) { return window.__panneWasm ? Promise.reject(new Error('panne')) : o.apply(this, a); };
      WebAssembly.instantiate = function (...a) { return window.__panneWasm ? Promise.reject(new Error('panne')) : i.apply(this, a); }; })();`);
    await page.goto(adr());
    const reessayer = page.getByRole('button', { name: 'Réessayer' });
    await reessayer.waitFor({ timeout: 20000 });
    assert.equal(await page.getByText('La carte ne peut pas s’afficher ici.').count(), 1);
    assert.equal(await bouton(page, 'Plein écran').count(), 0, 'pas de « Plein écran » en erreur dans la page');
    await page.screenshot({ path: `${SHOTS}/1440-erreur.png` });
    await page.evaluate(() => { (window as Any).__panneWasm = false; });
    await reessayer.click();
    await attendreCarte(page);
    assert.equal(await bouton(page, 'Plein écran').count(), 1);
    await c.ctx.close();
  });
});
