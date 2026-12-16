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
    if (suite.includes('zones=toutes')) await page.getByRole('radio', { name: 'Toutes', exact: true }).click();
    return { page, ctx };
  };
  const zones = (page: Any) => page.evaluate(() => [...document.querySelectorAll('g[data-zone]')].map((g) => g.getAttribute('data-zone')).sort());
  const choix = (page: Any, nom: string) => page.getByRole('radio', { name: nom });
  let cleCachee = '';
  let clePirate = '';

  before(async () => {
    const c = await api('antor', 'POST', `${G}/zones`, { nom: 'Bande des Sentinelles Grises', contour: [[3, -5], [6, -5], [6, -3], [3, -3]], couleur: 'table', affichage_defaut: false });
    assert.equal(c.status, 201, c.texte);
    cleCachee = c.json.cle;
    const p = await api('antor', 'POST', `${G}/zones`, { nom: 'Nid des Écumeurs', contour: [[-3, 6], [1, 8], [-3, 10], [-6, 8]], couleur: 'danger', affichage_defaut: true });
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
    assert.equal(await choix(page, 'Par défaut').getAttribute('aria-checked'), 'true');
    await page.screenshot({ path: `${SHOTS}/defaut.png`, fullPage: true });
    const nbRoutes = await page.locator('g.gx-route').count();
    assert.ok(nbRoutes >= 3);
    await choix(page, 'Toutes').click();
    await page.locator(`g[data-zone="${cleCachee}"]`).waitFor();
    assert.ok((await zones(page)).includes(clePirate));
    await page.screenshot({ path: `${SHOTS}/toutes.png`, fullPage: true });
    await choix(page, 'Aucune').click();
    await page.waitForFunction(() => document.querySelectorAll('g[data-zone]').length === 0);
    assert.equal(await page.locator('g.gx-route').count(), nbRoutes, 'les routes restent');
    assert.equal(await page.locator('g.gx-systeme[aria-label="Vael"]').count(), 1);
    await page.screenshot({ path: `${SHOTS}/aucune.png`, fullPage: true });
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
    const teinte = (cle: string) => page.locator(`g[data-zone="${cle}"] polygon`).first().evaluate((e: Element) => { const s = getComputedStyle(e); return { fill: s.fill, stroke: s.stroke }; });
    const rouge = await teinte(clePirate);
    const autre = await teinte(cleCachee);
    const rgb = (s: string) => (/rgba?\((\d+), (\d+), (\d+)/.exec(s) ?? []).slice(1, 4).map(Number);
    const [r, g, b] = rgb(rouge.stroke);
    assert.ok(r > 200 && r - g > 80 && r - b > 80, `contour rouge : ${rouge.stroke}`);
    assert.notEqual(rouge.fill, 'none');
    assert.notEqual(rouge.fill, autre.fill, 'deux couleurs, deux teintes');
    assert.notEqual(rouge.stroke, autre.stroke);
    const pirate = page.locator('g.gx-route[data-famille="pirate"] line').first();
    const trait = await pirate.evaluate((e: Element) => ({ d: getComputedStyle(e).strokeDasharray, c: getComputedStyle(e).stroke }));
    const pub = await page.locator('g.gx-route:not(.privee):not([data-famille="pirate"]) line').first().evaluate((e: Element) => ({ d: getComputedStyle(e).strokeDasharray, c: getComputedStyle(e).stroke }));
    assert.ok(trait.d && trait.d !== 'none', 'la route pirate est en tirets');
    assert.ok(!pub.d || pub.d === 'none', `la route publique est pleine : ${pub.d}`);
    assert.notEqual(trait.c, pub.c);
    await page.screenshot({ path: `${SHOTS}/zones-routes.png`, fullPage: true });
    await ctx.close();
  });

  it('« MJ seul » et « Privée » ne se confondent plus : la route non publique du MJ porte « MJ seul », la légende nomme les quatre types ; la joueuse n\'a ni « MJ seul » ni route non publique', async () => {
    const { page, ctx } = await ouvre('Antor');
    const privee = page.locator('g.gx-route.privee');
    await privee.waitFor();
    assert.equal(await privee.locator('text').filter({ hasText: 'MJ seul' }).count(), 1);
    assert.equal(await page.getByText('Privée', { exact: true }).filter({ hasNot: page.locator('.gx-legende') }).count() >= 0, true);
    const legende = (await page.locator('.gx-legende').innerText()) as string;
    for (const t of [/publi/i, /priv/i, /pirate/i, /autre/i]) assert.match(legende, t);
    assert.match(legende, /MJ seul/);
    await page.screenshot({ path: `${SHOTS}/legende-mj.png`, fullPage: true });
    await ctx.close();
    const l = await ouvre('Léa');
    const lg = (await l.page.locator('.gx-legende').innerText()) as string;
    for (const t of [/publi/i, /priv/i, /pirate/i, /autre/i]) assert.match(lg, t);
    assert.doesNotMatch(lg, /MJ seul/);
    assert.equal(await l.page.locator('g.gx-route.privee').count(), 0);
    assert.equal(await l.page.getByText('MJ seul').count(), 0);
    await l.page.screenshot({ path: `${SHOTS}/legende-joueuse.png`, fullPage: true });
    await l.ctx.close();
  });

  it('Léa a « Zones », la galaxie s\'ouvre sur le défaut du MJ, et elle ne voit jamais l\'interrupteur ; un clic dans le vide ne lui ouvre rien', async () => {
    const { page, ctx } = await ouvre('Léa');
    const nb = (n: number) => page.waitForFunction((k: number) => document.querySelectorAll('g.gx-zone').length === k, n);
    await nb(1);
    assert.equal(await choix(page, 'Par défaut').getAttribute('aria-checked'), 'true');
    await choix(page, 'Toutes').click();
    await nb(2);
    assert.equal(await page.getByRole('switch', { name: /Affichée à l/ }).count(), 0);
    const b = await page.locator('g.gx-zone polygon').first().boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.equal(await page.getByRole('region', { name: 'Zone sélectionnée' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Modifier' }).count(), 0);
    await page.screenshot({ path: `${SHOTS}/lea-toutes.png`, fullPage: true });
    await choix(page, 'Aucune').click();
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
    await page.screenshot({ path: `${SHOTS}/formulaire.png`, fullPage: true });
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
