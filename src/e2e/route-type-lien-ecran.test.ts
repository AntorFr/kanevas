// ecrans: outil
// Browser test of kanevas-outils-format-evolue-routes (B-81, E-21), written from the exit criterion — not from the code.
// Stub world with the seed. Screenshots go to /tmp/cap-route-type-lien (never into the workspace).
// Waits are on what the user sees (or on the answer to the gesture), never on `networkidle` nor on a delay.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecteEdition, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-route-type-lien';
mkdirSync(SHOTS, { recursive: true });

describe('E-21 : le type de lien d’une route', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let adresse = '';
  let base = '';
  const hors = async (page: Any, nom: string) => page.screenshot({ path: `${SHOTS}/${nom}.png`, fullPage: true });
  const systeme = (page: Any, nom: string) => page.locator(`g.gx-systeme[aria-label="${nom}"]`);
  const section = (page: Any, nom: string) => page.getByRole('region', { name: nom });
  const ouvre = async (compte: string, w: number, h = 900) => {
    const c = await connecteEdition(browser, srv.base, compte);
    await c.page.setViewportSize({ width: w, height: h });
    await c.page.goto(adresse);
    await systeme(c.page, 'Vael').waitFor();
    return c;
  };

  // The route is traced between a fresh system (placed through the API, one per scenario) and Vael of the seed.
  const nouveauSysteme = async (nom: string, q: number, r: number) => {
    const c = await connecteEdition(browser, srv.base, 'Antor');
    const res = await c.page.request.post(`${base}/systemes`, { data: { nom, q, r } });
    assert.equal(res.status(), 201, await res.text());
    await c.ctx.close();
  };
  const commande = async (page: Any, nom: string) => {
    const direct = page.getByRole('button', { name: nom, exact: true });
    if (await direct.count()) return direct.click();
    await page.getByRole('button', { name: 'Modifier la carte' }).click();
    await page.getByRole('menuitem', { name: nom }).click();
  };
  // The labels fold away with the system names while the map is zoomed out (E-21): zoom, with the wheel on the route itself, until they are drawn
  // (the buttons zoom on the middle of the map, which on the full-height map is no longer where the route is).
  const zoomer = async (page: Any, etiquette: Any, route: Any) => {
    let b = await route.locator('line.gx-route-touche').boundingBox();
    // the floating controls (modes, tools) cover the top left of the map and take the wheel: a route under them is brought down by a drag of the bare map first
    const couvert = () => page.evaluate((c: number[]) => !document.elementFromPoint(c[0]!, c[1]!)?.closest('svg.gx-svg'), [b.x + b.width / 2, b.y + b.height / 2]);
    for (let i = 0; i < 3 && (await couvert()); i++) {
      const carte = await page.locator('svg.gx-svg').boundingBox();
      const de = { x: carte.x + carte.width * 0.5, y: carte.y + carte.height * 0.55 };
      await page.mouse.move(de.x, de.y);
      await page.mouse.down();
      await page.mouse.move(de.x, de.y + 60, { steps: 4 });
      await page.mouse.move(de.x, de.y + 120, { steps: 4 });
      await page.mouse.up();
      b = await route.locator('line.gx-route-touche').boundingBox();
    }
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    for (let i = 0; i < 8 && (await etiquette.count()) === 0; i++) await page.mouse.wheel(0, -300);
  };

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-rtl-')), 'k.db') });
    browser = await launch();
    const a = await connecteEdition(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    const univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    adresse = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
    base = `/api/univers/${univers}/outils/swn/galaxie/galaxies/${adresse.split('/').pop()}`;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  // the titles are literal (the replay names a test by them): one scenario, played at the two widths
  const scenario1 = async (largeur: number) => {
      // each width on its own route: the pair is unique, so the first one is removed before the second pass
      const nom = `Havre ${largeur}`;
      await nouveauSysteme(nom, largeur === 1280 ? 3 : 4, largeur === 1280 ? 2 : 1);
      const { page, ctx } = await ouvre('Antor', largeur);
      await systeme(page, nom).waitFor();
      await hors(page, `${largeur}-01-carte`);
      await commande(page, 'Tracer une route');
      await systeme(page, nom).locator('.gx-point').click();
      await systeme(page, 'Vael').locator('.gx-point').click();
      const form = section(page, 'Nouvelle route');
      await form.getByText(`De ${nom} à Vael`).waitFor();
      const champ = form.getByLabel('Type de lien (facultatif)');
      await champ.waitFor();
      await champ.fill('Pirate');
      await hors(page, `${largeur}-02-formulaire`);
      const [rep] = await Promise.all([
        page.waitForResponse((r: Any) => r.url().endsWith('/routes') && r.request().method() === 'POST'),
        form.getByRole('button', { name: 'Tracer', exact: true }).click(),
      ]);
      const rid = (await rep.json()).id as number;
      await form.waitFor({ state: 'detached' });
      const etiquette = page.locator(`g[data-route="${rid}"] text`, { hasText: 'Pirate' });
      await zoomer(page, etiquette, page.locator(`g[data-route="${rid}"]`));
      await etiquette.waitFor();
      await hors(page, `${largeur}-03-etiquette`);

      // the panel of the route
      await page.locator(`g[data-route="${rid}"] line.gx-route-touche`).dispatchEvent('click');
      await page.getByText('Type : Pirate').waitFor();
      await hors(page, `${largeur}-04-panneau`);

      // Léa, route publique: the label is on her map, from the same blocks
      const lea = await ouvre('Léa', largeur);
      await lea.page.locator(`g[data-route="${rid}"] text`, { hasText: 'Pirate' }).waitFor();
      await hors(lea.page, `${largeur}-05-lea-publique`);

      // Antor makes it private (form of the panel): the type stays on his side
      const modifier = page.getByRole('button', { name: 'Modifier', exact: true });
      await modifier.click();
      const fm = page.getByRole('form', { name: 'Modifier la route' });
      assert.equal(await fm.getByLabel('Type de lien (facultatif)').inputValue(), 'Pirate', 'le formulaire reprend le type');
      await fm.getByRole('switch', { name: 'Route publique' }).click();
      await hors(page, `${largeur}-06-modifier`);
      await Promise.all([
        page.waitForResponse((r: Any) => r.url().endsWith(`/routes/${rid}`) && r.request().method() === 'PATCH'),
        fm.getByRole('button', { name: 'Enregistrer' }).click(),
      ]);
      await page.locator(`g[data-route="${rid}"].privee text`, { hasText: 'Pirate' }).waitFor();

      // Léa reloads: neither the route nor the type
      await lea.page.reload();
      await systeme(lea.page, 'Vael').waitFor();
      assert.equal(await lea.page.locator(`g[data-route="${rid}"]`).count(), 0);
      // the legend names the four types of route (« Route · type pirate »): it is not the type of this route
      assert.equal(await lea.page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => !e.closest('.gx-legende') && e.children.length === 0 && /pirate/i.test(e.textContent ?? '')).length), 0);
      await hors(lea.page, `${largeur}-07-lea-privee`);
      await lea.ctx.close();

      // clean up for the next width
      const r = await page.request.fetch(`${base}/routes/${rid}?version=${(await (await page.request.get(`${base}/blocs?de=-2,-2&a=9,9`)).json()).routes.find((x: Any) => x.id === rid).version}`, { method: 'DELETE' });
      assert.equal(r.status(), 204);
      await ctx.close();
  };
  it('1280 px : Antor trace Havre — Vael en « Pirate » ; étiquette sur la carte, « Type : Pirate » dans le panneau ; Léa la voit publique, plus rien privée', () => scenario1(1280));
  it('390 px : Antor trace Havre — Vael en « Pirate » ; étiquette sur la carte, « Type : Pirate » dans le panneau ; Léa la voit publique, plus rien privée', () => scenario1(390));

  it('formulaire : 41 caractères arrêtés dans le champ, rien envoyé ; champ blanc = aucun type', async () => {
    await nouveauSysteme('Havre bis', 2, 3);
    const { page, ctx } = await ouvre('Antor', 1280);
    await page.getByRole('button', { name: 'Tracer une route' }).click();
    await systeme(page, 'Havre bis').locator('.gx-point').click();
    await systeme(page, 'Vael').locator('.gx-point').click();
    const form = section(page, 'Nouvelle route');
    const champ = form.getByLabel('Type de lien (facultatif)');
    await champ.fill('x'.repeat(41));
    await form.getByText('Le type de lien fait 1 à 40 caractères.').waitFor();
    await hors(page, 'form-41');
    let envoye = false;
    page.on('request', (r: Any) => { if (r.url().endsWith('/routes') && r.method() === 'POST') envoye = true; });
    await form.getByRole('button', { name: 'Tracer', exact: true }).click();
    assert.equal(envoye, false, 'rien n’est envoyé');
    await champ.fill('   ');
    await form.getByText('Le type de lien fait 1 à 40 caractères.').waitFor({ state: 'detached' });
    const [rep] = await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/routes') && r.request().method() === 'POST'),
      form.getByRole('button', { name: 'Tracer', exact: true }).click(),
    ]);
    await rep.finished();
    await ctx.close();
  });

  // the titles are literal (the replay names a test by them): one scenario, played at the two widths
  const scenario2 = async (largeur: number) => {
      const nom = `Oblique ${largeur}`;
      const long = 'Convoi de contrebandiers armés du Rift'.slice(0, 40);
      await nouveauSysteme(nom, largeur === 1280 ? -1 : 0, largeur === 1280 ? 4 : 5);
      const { page, ctx } = await ouvre('Antor', largeur);
      await systeme(page, nom).waitFor();
      await commande(page, 'Tracer une route');
      await systeme(page, nom).locator('.gx-point').click();
      await systeme(page, 'Vael').locator('.gx-point').click();
      const form = section(page, 'Nouvelle route');
      await form.getByLabel('Type de lien (facultatif)').fill(long);
      const [rep] = await Promise.all([
        page.waitForResponse((r: Any) => r.url().endsWith('/routes') && r.request().method() === 'POST'),
        form.getByRole('button', { name: 'Tracer', exact: true }).click(),
      ]);
      const rid = (await rep.json()).id as number;
      await form.waitFor({ state: 'detached' });
      const etiquette = page.locator(`g[data-route="${rid}"] text.gx-route-type`);
      await zoomer(page, etiquette, page.locator(`g[data-route="${rid}"]`));
      await etiquette.waitFor();
      await hors(page, `${largeur}-08-long`);
      // abridged on the map, the full type as the tooltip
      const texte = (await etiquette.evaluate((e: Element) => e.lastChild?.textContent)) as string;
      assert.ok(texte.endsWith('…') && [...texte].length === 14, texte);
      assert.equal(await etiquette.locator('title').textContent(), long);
      // the rendered box never meets the route (screen space)
      const m = await page.evaluate(`(() => {
        const g = document.querySelector('g[data-route="${rid}"]');
        const l = g.querySelector('line:not(.gx-route-touche)');
        const t = g.querySelector('text.gx-route-type');
        const ctm = l.getScreenCTM();
        const a = new DOMPoint(l.x1.baseVal.value, l.y1.baseVal.value).matrixTransform(ctm);
        const b = new DOMPoint(l.x2.baseVal.value, l.y2.baseVal.value).matrixTransform(ctm);
        const r = t.getBoundingClientRect();
        return { a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, box: { x: r.x, y: r.y, w: r.width, h: r.height } };
      })()`);
      const { a, b, box } = m;
      let t0 = 0, t1 = 1, croise = true;
      for (const [o, d, lo, hi] of [[a.x, b.x - a.x, box.x, box.x + box.w], [a.y, b.y - a.y, box.y, box.y + box.h]] as const) {
        if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) croise = false; continue; }
        let u = (lo - o) / d, v = (hi - o) / d;
        if (u > v) [u, v] = [v, u];
        t0 = Math.max(t0, u); t1 = Math.min(t1, v);
        if (t0 > t1) croise = false;
      }
      assert.equal(croise, false, `la route traverse l’étiquette ${JSON.stringify(m)}`);
      // a click on the label selects the route (its panel opens)
      await etiquette.dispatchEvent('click');
      await page.getByText(`Type : ${long}`).waitFor();
      // clean up
      const v = (await (await page.request.get(`${base}/blocs?de=-2,-2&a=9,9`)).json()).routes.find((x: Any) => x.id === rid).version;
      assert.equal((await page.request.fetch(`${base}/routes/${rid}?version=${v}`, { method: 'DELETE' })).status(), 204);
      await ctx.close();
  };
  it('1280 px : étiquette d’un type long sur une route oblique : infobulle du type complet, jamais traversée, un clic la sélectionne', () => scenario2(1280));
  it('390 px : étiquette d’un type long sur une route oblique : infobulle du type complet, jamais traversée, un clic la sélectionne', () => scenario2(390));
});
