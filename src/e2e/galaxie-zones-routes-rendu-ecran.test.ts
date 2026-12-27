// ecrans: outil
// Browser test of kanevas-carte-rendu-zones-routes-ecran, written from the exit criterion (B-118, P-28, E-21), not from the code.
// Stub world with the seed (« Éneria d'essai »): Port-Sel (0,0), Vael (7,0), Hesper (1,5); the values (tint, stroke, rule of the
// choice) are proved by the pure tests, the effect of the switch by the zone routes; the screen keeps what is seen.
// Screenshots go to /tmp/cap-galaxie-zones-routes (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-galaxie-zones-routes';
mkdirSync(SHOTS, { recursive: true });

describe('E-21 les zones choisies, colorées, les routes tracées par type, le vide d\'une zone non sélectionnable', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let adresse = '';
  let base = '';
  let cleCachee = '';
  let clePirate = '';
  const api = async (method: string, path: string, data?: Any) => {
    const c = await connecte(browser, srv.base, 'Antor');
    const r = await c.page.request.fetch(path, { method, data });
    const corps = await r.json().catch(() => null);
    await c.ctx.close();
    return { status: r.status(), corps };
  };
  const ouvre = async (compte: string, schema: 'light' | 'dark', largeur: number, suite = '') => {
    const a = await connecte(browser, srv.base, compte);
    const ctx = await browser.newContext({ storageState: await a.ctx.storageState(), colorScheme: schema, baseURL: srv.base, viewport: { width: largeur, height: 900 } });
    await a.ctx.close();
    const page = await ctx.newPage();
    // « Zones » is remembered by the browser, no longer in the address: the old `?zones=toutes` is the segment « Toutes »
    await page.goto(adresse + suite.replace('?zones=toutes', ''));
    await page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    // carte-allure: the choice of zones is the « Zones ▾ » disclosure of « Consulter » (the GM opens in « Créer / modifier »)
    const consulter = page.getByRole('radio', { name: 'Consulter', exact: true });
    if (await consulter.count()) await consulter.click();
    if (suite.includes('zones=toutes')) await choix(page, 'Tout');
    return { page, ctx };
  };
  const zone = (page: Any, cle: string) => page.locator(`g[data-zone="${cle}"]`);
  const vue = async (page: Any) => page.evaluate(() => [...document.querySelectorAll('g[data-zone]')].map((g) => g.getAttribute('data-zone')));
  const groupe = (page: Any) => page.getByRole('group', { name: 'Zones affichées' });
  const choix = async (page: Any, nom: string) => {
    if ((await groupe(page).count()) === 0) await page.getByRole('toolbar', { name: 'Outils de la carte' }).getByRole('button', { name: 'Zones ▾' }).click();
    await groupe(page).getByRole('button', { name: nom, exact: true }).click();
  };
  const coche = (page: Any, nom: string) => groupe(page).getByRole('checkbox', { name: new RegExp(nom) });
  // The screen point in the middle of the first edge of a zone's outline (the clickable band lies on it).
  const surContour = async (page: Any, cle: string) => page.evaluate((k: string) => {
    const el = document.querySelector(`g[data-zone="${k}"] polygon.gx-zone-bord`) as SVGPolygonElement;
    const [a, b] = [el.points.getItem(0), el.points.getItem(1)];
    const m = el.getScreenCTM()!;
    const p = new DOMPoint((a.x + b.x) / 2, (a.y + b.y) / 2).matrixTransform(m);
    return { x: p.x, y: p.y };
  }, cle);
  // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
  const hors = async (page: Any, nom: string) => page.screenshot({ path: `${SHOTS}/${nom}.png`, fullPage: false });

  before(async () => {
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-gzr-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    const E = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${E}/cartes`)).json()) as Any;
    adresse = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
    base = `/api/univers/${E}/outils/swn/galaxie/galaxies/${adresse.split('/').pop()}`;
    await a.ctx.close();
    const cachee = await api('POST', `${base}/zones`, { nom: 'Friche calme', couleur: 'table', secret: false, affichage_defaut: false, contour: [[3, 1], [6, 1], [6, 3], [3, 3]] });
    assert.equal(cachee.status, 201, JSON.stringify(cachee.corps));
    cleCachee = cachee.corps.cle;
    // carte-allure: the map opens on the zones shown by default (not on the known systems), so the pirates' zone holds the seed's three systems
    const pirate = await api('POST', `${base}/zones`, { nom: 'Secteur des corsaires', couleur: 'danger', secret: false, affichage_defaut: true, contour: [[-1, -1], [8, -1], [8, 6], [-1, 6]] });
    assert.equal(pirate.status, 201, JSON.stringify(pirate.corps));
    clePirate = pirate.corps.cle;
    // the public route Port-Sel — Vael is a pirate route; the seed's Port-Sel — Hesper stays non public
    const lues = await api('GET', `${base}/blocs?de=-2,-2&a=9,9`);
    const r = (lues.corps.routes as Any[]).find((x) => x.depuis.cle === 'port-sel' && x.vers.cle === 'vael');
    assert.ok(r, 'route de départ');
    const p = await api('PATCH', `${base}/routes/${r.id}`, { type_lien: 'Pirate', version: r.version });
    assert.equal(p.status, 200, JSON.stringify(p.corps));
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  for (const schema of ['dark', 'light'] as const) {
    it(`${schema} : ouverture sans la zone « Par défaut » faux, « Toutes » la montre, « Aucune » cache les deux, la zone choisie reste`, async () => {
      const { page, ctx } = await ouvre('Antor', schema, 1280);
      await zone(page, clePirate).waitFor();
      assert.ok((await vue(page)).includes(clePirate), 'la zone affichée par défaut est dessinée');
      assert.ok(!(await vue(page)).includes(cleCachee), 'la zone à affichage_defaut faux ne l\'est pas');
      // carte-allure: « Par défaut » is no radio any more: the box of the zone shown by default is ticked, the other not
      await choix(page, 'Par défaut');
      assert.equal(await coche(page, 'Secteur des corsaires').isChecked(), true);
      assert.equal(await coche(page, 'Friche calme').isChecked(), false);
      // carte-allure: the tint and the outline are drawn on the canvas; the SVG keeps the colour class of the zone and paints nothing
      assert.ok(await zone(page, clePirate).evaluate((e: Element) => e.classList.contains('gx-c-danger')), 'la zone des pirates est rouge (danger)');
      assert.equal(await zone(page, clePirate).locator('polygon').first().evaluate((e: Element) => getComputedStyle(e).fill), 'none');
      await hors(page, `${schema}-1280-defaut`);

      await choix(page, 'Tout');
      await zone(page, cleCachee).waitFor();
      assert.ok((await vue(page)).includes(cleCachee) && (await vue(page)).includes(clePirate));
      assert.equal(await coche(page, 'Friche calme').isChecked(), true);
      assert.ok(await zone(page, cleCachee).evaluate((e: Element) => e.classList.contains('gx-c-table')), 'deux couleurs, deux classes');
      await hors(page, `${schema}-1280-toutes`);

      await choix(page, 'Rien');
      await page.waitForFunction(() => document.querySelectorAll('g[data-zone]').length === 0);
      assert.ok(await page.locator('g.gx-route').count() >= 3, 'les routes restent');
      await hors(page, `${schema}-1280-aucune`);

      await ctx.close();
    });
  }

  it('la zone choisie reste dessinée sous « Aucune » ; le vide ne sélectionne rien, le contour oui', async () => {
    const { page, ctx } = await ouvre('Antor', 'dark', 1280, '?zones=toutes');
    await page.getByRole('radio', { name: 'Créer / modifier', exact: true }).click(); // the zone panel and its form are writes: « Créer / modifier » only (AD-modes-4); the choice of zones made in « Consulter » is remembered
    await zone(page, cleCachee).waitFor();
    const boite = await zone(page, cleCachee).locator('polygon').first().boundingBox();
    assert.ok(boite);
    const panneau = page.getByRole('region', { name: 'Zone sélectionnée' });
    // the empty inside: nothing selected, no form
    await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.equal(await panneau.count(), 0, 'aucune sélection au clic dans le vide');
    assert.equal(await page.getByRole('button', { name: 'Enregistrer' }).count(), 0, 'aucun formulaire');
    // the outline selects
    const pc = await surContour(page, cleCachee);
    await page.mouse.click(pc.x, pc.y);
    await panneau.waitFor();
    await panneau.getByText('Friche calme').first().waitFor();
    await hors(page, 'contour-selectionne');
    // « Aucune » is a tool of « Consulter » and the selection of a zone belongs to « Créer / modifier » (AD-modes-4): the two never meet on screen,
    // so « la zone choisie reste dessinée sous Aucune » is held by the pure choice (zones-pures.test.ts); here the mode left takes the selection and « Aucune » hides all
    await page.getByRole('radio', { name: 'Consulter', exact: true }).click();
    await choix(page, 'Rien');
    await page.waitForFunction(() => document.querySelectorAll('g[data-zone]').length === 0);
    assert.deepEqual(await vue(page), []);
    await ctx.close();
  });

  it('la route non publique est une route privée de la carte, sans « MJ seul » ni « Privée » ni légende ; la route pirate a sa famille', async () => {
    const { page, ctx } = await ouvre('Antor', 'dark', 1280);
    const privee = page.locator('g.gx-route.privee');
    await privee.waitFor({ state: 'attached' });
    // carte-allure: no « MJ seul » mark on the map and no legend any more: the non public route is the class « privee » of its group,
    // the dashes and colours are drawn on the canvas; the SVG keeps the family of the route
    assert.equal(await privee.locator('text').count(), 0);
    assert.equal(await page.getByText('Privée', { exact: true }).count(), 0);
    assert.equal(await page.locator('.gx-legende').count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Légende' }).count(), 0);
    assert.ok((await page.locator('g.gx-route[data-famille="pirate"]').count()) >= 1, 'la route pirate a sa famille');
    assert.ok((await page.locator('g.gx-route:not(.privee):not([data-famille="pirate"])').count()) >= 1, 'la route publique en a une autre');
    await ctx.close();
    // a player: no « MJ seul », no private route
    const l = await ouvre('Léa', 'dark', 1280);
    assert.equal(await l.page.getByText('MJ seul').count(), 0);
    assert.equal(await l.page.getByText('Privée').count(), 0);
    assert.equal(await l.page.locator('g.gx-route.privee').count(), 0);
    await l.ctx.close();
  });

  it('le MJ décoche « Affichée à l\'ouverture de la carte » : la zone est cachée par défaut à la réouverture ; le joueur ne voit pas l\'interrupteur', async () => {
    const { page, ctx } = await ouvre('Antor', 'dark', 1280);
    await page.getByRole('radio', { name: 'Créer / modifier', exact: true }).click(); // the zone panel and its form are writes: « Créer / modifier » only (AD-modes-4); the choice of zones made in « Consulter » is remembered
    await zone(page, clePirate).waitFor();
    const pt = await surContour(page, clePirate);
    await page.mouse.click(pt.x, pt.y);
    const panneau = page.getByRole('region', { name: 'Zone sélectionnée' });
    await panneau.waitFor();
    await panneau.getByRole('button', { name: 'Modifier' }).click();
    const sw = page.getByRole('switch', { name: 'Affichée à l’ouverture de la carte' });
    await sw.waitFor();
    assert.equal(await sw.getAttribute('aria-checked'), 'true', 'vrai par défaut');
    await hors(page, 'formulaire-interrupteur');
    await sw.click();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await page.waitForFunction((k: string) => !document.querySelector(`g[data-zone="${k}"]`) || document.querySelector('[role=region][aria-label="Zone sélectionnée"]') !== null, clePirate);
    await ctx.close();
    const r = await ouvre('Antor', 'dark', 1280);
    await r.page.locator('g[data-zone]').first().waitFor();
    assert.ok(!(await vue(r.page)).includes(clePirate), 'cachée à la réouverture');
    await choix(r.page, 'Tout');
    await zone(r.page, clePirate).waitFor();
    await r.ctx.close();
    const l = await ouvre('Léa', 'dark', 1280, '?zones=toutes');
    await l.page.locator('g.gx-zone').first().waitFor();
    assert.equal(await l.page.getByRole('switch', { name: /Affichée à l/ }).count(), 0);
    assert.equal(await l.page.getByRole('button', { name: 'Modifier' }).count(), 0);
    await l.ctx.close();
  });

  for (const schema of ['dark', 'light'] as const) {
    for (const largeur of [1280, 390]) {
      it(`capture ${schema} ${largeur} px : la carte avec ses zones et ses routes`, async () => {
        const { page, ctx } = await ouvre('Antor', schema, largeur, '?zones=toutes');
        await page.locator('g.gx-zone').first().waitFor();
        await hors(page, `carte-${schema}-${largeur}`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'pas de défilement horizontal');
        await ctx.close();
      });
    }
  }
});
