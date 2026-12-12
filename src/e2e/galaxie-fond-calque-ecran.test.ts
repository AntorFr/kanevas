// ecrans: outil
// The galaxy's sky layer (kanevas-carte-rendu-galaxie-fond-calque, AD-fond-1, E-21): a `<canvas>` behind the SVG, at its pan and zoom,
// that carries pixels at opening and at the minimal zoom, the same for two openings, and intercepts nothing. The pure function (counts,
// fades) is proved by `fond-etoile.test.ts`; the screen keeps presence, stability and the click. Real server in stub mode, real Chromium.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-galaxie-fond-calque';
mkdirSync(SHOTS, { recursive: true });

describe('E-21 le fond de la galaxie : un calque canvas derrière le SVG', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let adresse = '';

  const ouvre = async (schema: 'light' | 'dark') => {
    const a = await connecte(browser, srv.base, 'Antor');
    const ctx = await browser.newContext({ storageState: await a.ctx.storageState(), colorScheme: schema, baseURL: srv.base, viewport: { width: 1280, height: 900 } });
    await a.ctx.close();
    const page = await ctx.newPage();
    await page.goto(adresse);
    await page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    await page.locator('canvas.gx-fond').waitFor();
    await attendrePixels(page);
    return { page, ctx };
  };
  /** Non-transparent pixels and the strongest alpha of the layer, read from the canvas itself. */
  const lire = (page: Any) => page.locator('canvas.gx-fond').evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0, max = 0;
    for (let i = 3; i < d.length; i += 4) { if (d[i] > 0) n++; if (d[i] > max) max = d[i]; }
    return { n, max, w: c.width, h: c.height };
  });
  const attendrePixels = (page: Any) => page.waitForFunction(() => {
    const c = document.querySelector('canvas.gx-fond') as HTMLCanvasElement | null;
    if (!c || !c.width) return false;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
    return false;
  }, null, { timeout: 15000 });
  /** A hash of the layer (stability between two openings). */
  const empreinte = (page: Any) => page.locator('canvas.gx-fond').evaluate((c: HTMLCanvasElement) => c.toDataURL());

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-gxf-')), 'k.db') });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    const E = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${E}/cartes`)).json()) as Any;
    adresse = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  const presenceEtStabilite = async (schema: 'light' | 'dark') => {
    const un = await ouvre(schema);
    const geo = await un.page.evaluate(() => {
      const f = document.querySelector('canvas.gx-fond')!;
      const s = document.querySelector('svg.gx-svg')!;
      const cs = getComputedStyle(f);
      const pos = f.compareDocumentPosition(s);
      return { hidden: f.getAttribute('aria-hidden'), pe: cs.pointerEvents, avant: !!(pos & Node.DOCUMENT_POSITION_FOLLOWING), texte: f.textContent, zf: cs.zIndex, zs: getComputedStyle(s).zIndex, pf: cs.position, ps: getComputedStyle(s).position, nb: document.querySelectorAll('canvas.gx-fond').length };
    });
    assert.equal(geo.nb, 1);
    assert.equal(geo.hidden, 'true');
    assert.equal(geo.pe, 'none');
    assert.equal(geo.avant, true, 'le calque précède le SVG dans le DOM (dessous)');
    assert.equal(geo.texte, '');
    const p = await lire(un.page);
    assert.ok(p.n > 0, 'pixels non vides à l\'ouverture');
    const carte = await un.page.locator('.gx-carte').boundingBox();
    const toile = await un.page.locator('canvas.gx-fond').boundingBox();
    assert.ok(Math.abs(carte.width - toile.width) < 1.5 && Math.abs(carte.height - toile.height) < 1.5, 'le calque couvre la carte');
    await un.page.screenshot({ path: `${SHOTS}/ouverture-${schema}.png` });
    const e1 = await empreinte(un.page);
    await un.ctx.close();
    const deux = await ouvre(schema);
    const e2 = await empreinte(deux.page);
    await deux.ctx.close();
    assert.equal(e1, e2, 'deux ouvertures de la même galaxie donnent le même calque');
  };
  const zoomMinimal = async (schema: 'light' | 'dark') => {
    const { page, ctx } = await ouvre(schema);
    const avant = await empreinte(page);
    const moins = page.getByRole('button', { name: 'Zoom arrière' });
    for (let i = 0; i < 40 && !(await moins.isDisabled()); i++) await moins.click();
    assert.equal(await moins.isDisabled(), true, '« − » désactivé au zoom minimal');
    await page.waitForFunction((h: string) => (document.querySelector('canvas.gx-fond') as HTMLCanvasElement).toDataURL() !== h, avant, { timeout: 10000 });
    const min = await lire(page);
    assert.ok(min.n > 0, 'des voiles au zoom minimal');
    await page.screenshot({ path: `${SHOTS}/zoom-min-${schema}.png` });
    await ctx.close();
  };

  it("light : le calque est derrière le SVG, muet, aria-hidden, plein à l'ouverture, identique d'une ouverture à l'autre", () => presenceEtStabilite('light'));
  it('light : au zoom minimal le calque porte encore des pixels (les voiles) et suit le zoom', () => zoomMinimal('light'));
  it("dark : le calque est derrière le SVG, muet, aria-hidden, plein à l'ouverture, identique d'une ouverture à l'autre", () => presenceEtStabilite('dark'));
  it('dark : au zoom minimal le calque porte encore des pixels (les voiles) et suit le zoom', () => zoomMinimal('dark'));

  it('le calque n\'intercepte rien : un clic sur un système le sélectionne, un glisser déplace la vue', async () => {
    const { page, ctx } = await ouvre('light');
    const vael = page.locator('g.gx-systeme[aria-label="Vael"]');
    assert.equal(await vael.locator('.gx-point').evaluate((c: Element) => { const r = c.getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!el && el.tagName !== 'CANVAS' && !!el.closest('svg.gx-svg'); }), true, 'le point sous le pointeur est du SVG');
    await vael.click();
    assert.equal(await vael.getAttribute('aria-pressed'), 'true', 'Vael est sélectionné');
    await page.getByRole('heading', { name: 'Vael' }).first().waitFor();
    const avant = await empreinte(page);
    const b = await page.locator('.gx-carte').boundingBox();
    // a bare spot of the map: the top left holds the floating controls
    const [x0, y0] = [b.x + b.width * 0.5, b.y + b.height * 0.8];
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move(x0 + 160, y0 + 60, { steps: 6 });
    await page.mouse.up();
    await page.waitForFunction((ref: string) => (document.querySelector('canvas.gx-fond') as HTMLCanvasElement).toDataURL() !== ref, avant);
    assert.notEqual(await empreinte(page), avant, 'le calque suit le glisser');
    await ctx.close();
  });
});
