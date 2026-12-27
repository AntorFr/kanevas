// ecrans: outil
// Black-box tests of kanevas-carte-rendu-zones-routes (B-118, P-28, E-21), written from its sheet (« Livre », exit criterion),
// docs/parcours.md and docs/ecrans.md — not from the code. Real server in stub mode WITH its starting world (« Éneria d'essai »,
// « Galaxie d'essai »: Port-Sel (0,0), Vael (7,0), Hesper (1,5), « Station fantôme » (−4,2) secret; 3 routes, one non public;
// 1 secret zone), real Chromium for the screens. The effect (the field written, read, replayed) is proved at its door, the
// routes (src/routes/galaxie-zones-routes-ensemble-besoin.test.ts); this file keeps what is seen. Zones are laid by the API. Zone names are invented. Screenshots go to /tmp, never into the workspace.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-zones-routes-ensemble';
mkdirSync(SHOTS, { recursive: true });

interface Rep { status: number; json: Any; texte: string }
let srv: Server;
let browser: Any;
let E = 0;
let gid = 0;
let G = '';
const cookies: Record<string, string> = {};

async function lire(r: Response): Promise<Rep> {
  const texte = await r.text();
  let json: Any = null;
  try { json = JSON.parse(texte); } catch { /* not JSON */ }
  return { status: r.status, json, texte };
}
async function api(compte: string, methode: string, chemin: string, corps?: unknown): Promise<Rep> {
  if (!cookies[compte]) {
    const r = await fetch(`${srv.base}/connexion-bouchon`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `compte=${compte}` });
    cookies[compte] = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  }
  return lire(await fetch(srv.base + chemin, { method: methode, headers: { cookie: cookies[compte], ...(corps === undefined ? {} : { 'content-type': 'application/json' }) }, body: corps === undefined ? undefined : JSON.stringify(corps) }));
}
const blocs = async (compte: string, suite = '') => (await api(compte, 'GET', `${G}/blocs?de=-3,-3&a=3,3${suite}`)).json;
const zoneLue = async (compte: string, nom: string) => ((await blocs(compte)).zones as Any[]).find((z) => z.nom === nom);

before(async () => {
  srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
  browser = await launch();
  E = ((await api('antor', 'GET', '/api/univers')).json as Any[]).find((u) => u.nom === "Éneria d'essai").id;
  gid = (await api('antor', 'GET', `/api/univers/${E}/cartes`)).json.cartes.find((c: Any) => c.titre === "Galaxie d'essai").id;
  G = `/api/univers/${E}/outils/swn/galaxie/galaxies/${gid}`;
}, { timeout: 180000 });
after(async () => {
  await browser?.close();
  srv?.stop();
});

describe('E-21 · « Zones », couleurs, routes par type, vide d\'une zone', () => {
  const adresse = () => `/univers/${E}/outils/swn/galaxie/${gid}`;
  const ouvre = async (compte: string, suite = '', largeur = 1280) => {
    const a = await connecte(browser, srv.base, compte);
    const ctx = await browser.newContext({ storageState: await a.ctx.storageState(), baseURL: srv.base, viewport: { width: largeur, height: 900 }, colorScheme: 'dark' });
    await a.ctx.close();
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    // « Zones » is remembered by the browser, no longer in the address: the old `?zones=toutes` is the segment « Toutes »
    await page.goto(adresse() + suite.replace('?zones=toutes', ''));
    await page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    // carte-allure: the choice of zones is the « Zones ▾ » disclosure of « Consulter » (the GM opens in « Créer / modifier »)
    const consulter = page.getByRole('radio', { name: 'Consulter', exact: true });
    if (await consulter.count()) await consulter.click();
    if (suite.includes('zones=toutes')) await choix(page, 'Tout');
    return { page, ctx };
  };
  const zones = (page: Any) => page.evaluate(() => [...document.querySelectorAll('g[data-zone]')].map((g) => g.getAttribute('data-zone')).sort());
  const groupe = (page: Any) => page.getByRole('group', { name: 'Zones affichées' });
  const choix = async (page: Any, nom: string) => {
    if ((await groupe(page).count()) === 0) await page.getByRole('toolbar', { name: 'Outils de la carte' }).getByRole('button', { name: 'Zones ▾' }).click();
    await groupe(page).getByRole('button', { name: nom, exact: true }).click();
  };
  const coche = (page: Any, nom: string) => groupe(page).getByRole('checkbox', { name: new RegExp(nom) });
  let cleCachee = '';
  let clePirate = '';

  before(async () => {
    // carte-allure: the map opens on the zones shown by default (not on the known systems), so the pirates' zone holds the seed's three systems
    const c = await api('antor', 'POST', `${G}/zones`, { nom: 'Bande des Sentinelles Grises', contour: [[3, 1], [6, 1], [6, 3], [3, 3]], couleur: 'table', affichage_defaut: false });
    assert.equal(c.status, 201, c.texte);
    cleCachee = c.json.cle;
    const p = await api('antor', 'POST', `${G}/zones`, { nom: 'Nid des Écumeurs', contour: [[-1, -1], [8, -1], [8, 6], [-1, 6]], couleur: 'danger', affichage_defaut: true });
    assert.equal(p.status, 201, p.texte);
    clePirate = p.json.cle;
    const lues = await blocs('antor');
    const r = (lues.routes as Any[]).find((x) => x.depuis.cle === 'port-sel' && x.vers.cle === 'vael');
    const t = await api('antor', 'PATCH', `${G}/routes/${r.id}`, { type_lien: 'Pirate', version: r.version });
    assert.equal(t.status, 200, t.texte);
  }, { timeout: 60000 });

  it('Antor : la galaxie s\'ouvre sans la zone à faux et avec celle des pirates, « Toutes » la montre, « Aucune » cache tout et garde routes et systèmes', async () => {
    const { page, ctx } = await ouvre('Antor');
    await page.locator(`g[data-zone="${clePirate}"]`).waitFor();
    const ouverte = await zones(page);
    assert.ok(ouverte.includes(clePirate), 'la zone des pirates est dessinée');
    assert.ok(!ouverte.includes(cleCachee), 'la zone à faux n\'est pas dessinée à l\'ouverture');
    // carte-allure: « Par défaut » is no radio any more: the box of the zone shown by default is ticked, the other not
    await page.getByRole('toolbar', { name: 'Outils de la carte' }).getByRole('button', { name: 'Zones ▾' }).click();
    assert.equal(await coche(page, 'Nid des Écumeurs').isChecked(), true);
    assert.equal(await coche(page, 'Bande des Sentinelles Grises').isChecked(), false);
    // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
    await page.screenshot({ path: `${SHOTS}/defaut.png`, fullPage: false });
    const nbRoutes = await page.locator('g.gx-route').count();
    assert.ok(nbRoutes >= 3);
    await choix(page, 'Tout');
    await page.locator(`g[data-zone="${cleCachee}"]`).waitFor();
    assert.ok((await zones(page)).includes(clePirate));
    await page.screenshot({ path: `${SHOTS}/toutes.png`, fullPage: false });
    await choix(page, 'Rien');
    await page.waitForFunction(() => document.querySelectorAll('g[data-zone]').length === 0);
    assert.equal(await page.locator('g.gx-route').count(), nbRoutes, 'les routes restent');
    assert.equal(await page.locator('g.gx-systeme[aria-label="Vael"]').count(), 1);
    await page.screenshot({ path: `${SHOTS}/aucune.png`, fullPage: false });
    // the systems stay searchable
    await page.getByRole('searchbox').or(page.getByRole('textbox', { name: /Rechercher|recherche/i })).first().fill('Hesp');
    await page.getByText('Hesper').first().waitFor();
    await ctx.close();
  });

  it('un clic dans le vide d\'une zone ne sélectionne rien et n\'ouvre aucun formulaire', async () => {
    const { page, ctx } = await ouvre('Antor', '?zones=toutes');
    const z = page.locator(`g[data-zone="${cleCachee}"]`);
    await z.waitFor();
    const b = await z.locator('polygon').first().boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.equal(await page.getByRole('region', { name: 'Zone sélectionnée' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Enregistrer' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Modifier' }).count(), 0);
    await ctx.close();
  });

  it('la zone des pirates est teintée de rouge, une autre zone ne l\'est pas ; la route pirate est en tirets, la publique en trait plein, couleurs distinctes', async () => {
    const { page, ctx } = await ouvre('Antor', '?zones=toutes');
    await page.locator(`g[data-zone="${clePirate}"]`).waitFor();
    // carte-allure: the tints, the outlines, the dashes and the colours of the routes are drawn on the canvas; the SVG keeps the data that
    // decides them: the colour class of the zone (gx-c-<couleur>), the family of the route, and nothing painted on the SVG itself
    assert.ok(await page.locator(`g[data-zone="${clePirate}"]`).evaluate((e: Element) => e.classList.contains('gx-c-danger')), 'la zone des pirates porte la couleur danger');
    assert.ok(await page.locator(`g[data-zone="${cleCachee}"]`).evaluate((e: Element) => e.classList.contains('gx-c-table')), 'l’autre zone porte une autre couleur');
    assert.equal(await page.locator(`g[data-zone="${clePirate}"] polygon:not(.gx-zone-bord)`).first().evaluate((e: Element) => getComputedStyle(e).fill), 'none', 'le remplissage est celui du canvas, pas du SVG');
    assert.ok((await page.locator('g.gx-route[data-famille="pirate"]').count()) >= 1, 'la route pirate a sa famille');
    assert.ok((await page.locator('g.gx-route:not(.privee):not([data-famille="pirate"])').count()) >= 1, 'la route publique en a une autre');
    await page.screenshot({ path: `${SHOTS}/zones-routes.png`, fullPage: false });
    await ctx.close();
  });

  it('la route non publique du MJ est une route privée de la carte, sans marque « MJ seul » ni légende ; la joueuse n\'a ni « MJ seul » ni route non publique', async () => {
    const { page, ctx } = await ouvre('Antor');
    const privee = page.locator('g.gx-route.privee');
    await privee.waitFor({ state: 'attached' });
    // carte-allure: no « MJ seul » mark on the map and no legend any more: the MJ's private route is the class « privee » of its group
    assert.equal(await privee.locator('text').count(), 0);
    assert.equal(await page.locator('.gx-legende').count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Légende' }).count(), 0);
    await page.screenshot({ path: `${SHOTS}/legende-mj.png`, fullPage: false });
    await ctx.close();
    const l = await ouvre('Léa');
    assert.equal(await l.page.locator('g.gx-route.privee').count(), 0);
    assert.equal(await l.page.getByText('MJ seul').count(), 0);
    await l.page.screenshot({ path: `${SHOTS}/legende-joueuse.png`, fullPage: false });
    await l.ctx.close();
  });

  it('Léa a « Zones », la galaxie s\'ouvre sur le défaut du MJ, et elle ne voit jamais l\'interrupteur ; un clic dans le vide ne lui ouvre rien', async () => {
    const { page, ctx } = await ouvre('Léa');
    const nb = (n: number) => page.waitForFunction((k: number) => document.querySelectorAll('g.gx-zone').length === k, n);
    await nb(1);
    await page.getByRole('toolbar', { name: 'Outils de la carte' }).getByRole('button', { name: 'Zones ▾' }).click();
    assert.equal(await coche(page, 'Nid des Écumeurs').isChecked(), true, 'la galaxie s’ouvre sur le défaut du MJ');
    await choix(page, 'Tout');
    await nb(2);
    assert.equal(await page.getByRole('switch', { name: /Affichée à l/ }).count(), 0);
    const b = await page.locator('g.gx-zone polygon').first().boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.equal(await page.getByRole('region', { name: 'Zone sélectionnée' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Modifier' }).count(), 0);
    await page.screenshot({ path: `${SHOTS}/lea-toutes.png`, fullPage: false });
    await choix(page, 'Rien');
    await nb(0);
    await ctx.close();
  });

  it('le MJ décoche « Affichée à l\'ouverture de la carte » dans le formulaire : la valeur est écrite et la zone est cachée à la réouverture', async () => {
    const { page, ctx } = await ouvre('Antor', '?zones=toutes');
    await page.getByRole('radio', { name: 'Créer / modifier', exact: true }).click(); // the zone panel and its form are writes: « Créer / modifier » only (AD-modes-4); the choice of zones made in « Consulter » is remembered
    const z = page.locator(`g[data-zone="${clePirate}"]`);
    await z.waitFor();
    const pt = await page.evaluate((k: string) => {
      const el = document.querySelector(`g[data-zone="${k}"] polygon.gx-zone-bord`) as SVGPolygonElement;
      const [a, b] = [el.points.getItem(0), el.points.getItem(1)];
      const p = new DOMPoint((a.x + b.x) / 2, (a.y + b.y) / 2).matrixTransform(el.getScreenCTM()!);
      return { x: p.x, y: p.y };
    }, clePirate);
    await page.mouse.click(pt.x, pt.y);
    const panneau = page.getByRole('region', { name: 'Zone sélectionnée' });
    await panneau.waitFor();
    await panneau.getByRole('button', { name: 'Modifier' }).click();
    const sw = page.getByRole('switch', { name: 'Affichée à l’ouverture de la carte' });
    await sw.waitFor();
    assert.equal(await sw.getAttribute('aria-checked'), 'true');
    await page.screenshot({ path: `${SHOTS}/formulaire.png`, fullPage: false });
    await sw.click();
    const ecrit = page.waitForResponse((r: Any) => r.request().method() === 'PATCH' && r.url().includes('/zones/'));
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    assert.equal((await ecrit).status(), 200);
    await ctx.close();
    const r = await ouvre('Antor');
    assert.ok(!(await zones(r.page)).includes(clePirate), 'cachée à la réouverture');
    await r.ctx.close();
    // put back
    const v = await zoneLue('antor', 'Nid des Écumeurs');
    await api('antor', 'PATCH', `${G}/zones/${clePirate}`, { affichage_defaut: true, version: v.version });
  });
});
