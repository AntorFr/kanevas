// ecrans: outil
// The galaxy map draws its stars by class and size and opens on the known zone (kanevas-carte-rendu-galaxie-systemes-carte,
// AD-galaxie-systemes-3 and 4, E-21). Real server in stub mode (the stub's starting world: Port-Sel (0,0), Vael (7,0), Hesper (1,5),
// « Station fantôme » secret), real SQLite, real Chromium. The pure rules (radius, framing, names) are proved in
// `carte-rendu-pures.test.ts`; the screen keeps what is seen: the opening view, two systems that differ, both themes, 390 px, the empty sky.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-galaxie-rendu-carte';
mkdirSync(SHOTS, { recursive: true });
/** The heart colour of a star by spectral class, as the map paints it. */
const COEURS: Record<string, readonly number[]> = {
  M: [255, 205, 160], K: [255, 228, 180], G: [255, 248, 210], F: [255, 252, 235], A: [238, 243, 255], B: [215, 230, 255],
};

describe('E-21 la carte de la galaxie : étoiles par classe et taille, ouverture sur la zone connue', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let dbPath = '';
  let adresse = '';
  const sql = (fn: (db: Any) => void) => { const db = new Database(dbPath); try { fn(db); } finally { db.close(); } };
  const systeme = (page: Any, nom: string) => page.locator(`g.gx-systeme[aria-label="${nom}"]`);

  const ouvre = async (compte: string, schema: 'light' | 'dark', largeur: number, densite = 1) => {
    const a = await connecte(browser, srv.base, compte);
    const ctx = await browser.newContext({ storageState: await a.ctx.storageState(), colorScheme: schema, baseURL: srv.base, viewport: { width: largeur, height: 900 }, deviceScaleFactor: densite });
    await a.ctx.close();
    const page = await ctx.newPage();
    await page.goto(adresse);
    return { page, ctx };
  };
  // carte-allure: the star's glow is painted on the canvas (the SVG `.gx-point` is transparent): its colour is the opaque heart of the
  // glow, the canvas pixel at the star's centre, read as « rgb(r, g, b) ».
  const coeurCarte = (page: Any, nom: string) => page.evaluate((n: string) => {
    const t = document.querySelector(`g.gx-systeme[aria-label="${n}"] .gx-zone-touche`)!.getBoundingClientRect();
    const c = document.querySelector('canvas.gx-fond') as HTMLCanvasElement;
    const b = c.getBoundingClientRect();
    const d = c.getContext('2d')!.getImageData(Math.round(((t.x + t.width / 2 - b.x) * c.width) / b.width), Math.round(((t.y + t.height / 2 - b.y) * c.height) / b.height), 1, 1).data;
    return `rgb(${d[0]}, ${d[1]}, ${d[2]})`;
  }, nom);
  /** The disc of a system: radius (user units, which follow the zoom of the opening view) and the class; `fond` is the canvas heart of its star. */
  const disque = async (page: Any, nom: string) => ({
    ...(await systeme(page, nom).locator('.gx-point').evaluate((c: Element) => ({ r: Number(c.getAttribute('r')), classe: c.getAttribute('data-classe') }))),
    fond: await coeurCarte(page, nom),
  });
  const dansLaCarte = async (page: Any, nom: string) => {
    const [c, p] = await Promise.all([page.locator('.gx-carte').boundingBox(), systeme(page, nom).locator('.gx-point').boundingBox()]);
    return p.x >= c.x && p.y >= c.y && p.x + p.width <= c.x + c.width && p.y + p.height <= c.y + c.height;
  };

  before(async () => {
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-gxr-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    const E = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${E}/cartes`)).json()) as Any;
    adresse = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
    await a.ctx.close();
    // two defined systems that differ: Vael large with a free colour, Port-Sel small with none (its class is drawn from its key)
    sql((db) => {
      db.prepare("UPDATE swn_systemes SET taille = 1, couleur = '#d8352a', classe = NULL WHERE cle = 'vael'").run();
      db.prepare("UPDATE swn_systemes SET taille = 0, couleur = NULL, classe = NULL WHERE cle = 'port-sel'").run();
    });
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  // The map lays its SVG marks at render and paints its canvas at the next frame: a mark on screen does not say the sky is there.
  // Both canvas reads wait, in the page and frame by frame, for the expected colour; a timeout is swallowed, the assertions that
  // follow read the canvas again and report what was painted.
  const attendsPeint = (page: Any, condition: (arg: Any) => unknown, arg: Any) =>
    page.waitForFunction(condition, arg, { timeout: 15000, polling: 'raf' }).catch(() => undefined);
  /** In the page: the class and canvas pixel of each drawn star in view; with `coeurs`, whether there are some and all are painted. */
  const etoilesTirees = (coeurs: Record<string, readonly number[]> | null): Any => {
    const c = document.querySelector('canvas.gx-fond') as HTMLCanvasElement, b = c.getBoundingClientRect(), g = c.getContext('2d')!;
    const lues = [...document.querySelectorAll('circle.gx-genere')].map((m) => ({ classe: m.getAttribute('data-classe') ?? '', t: m.getBoundingClientRect() }))
      .map(({ classe, t }) => ({ classe, x: Math.floor(((t.x + t.width / 2 - b.x) * c.width) / b.width), y: Math.floor(((t.y + t.height / 2 - b.y) * c.height) / b.height) }))
      .filter(({ x, y }) => x >= 0 && y >= 0 && x < c.width && y < c.height)
      .map(({ classe, x, y }) => ({ classe, rgb: [...g.getImageData(x, y, 1, 1).data.slice(0, 3)] }));
    if (!coeurs) return lues;
    return lues.length > 0 && lues.every((p) => p.rgb.every((v, i) => Math.abs(v - coeurs[p.classe]![i]!) <= 30));
  };

  // and each drawn star is painted in the colour of its class: the canvas pixel at its centre is the heart of its glow. A drawn
  // star is a few px wide and its glow falls off at once: the same view at 4 device px per CSS px, so that the pixel is the heart.
  const peintesDeLeurClasse = async (schema: 'light' | 'dark') => {
    const { page, ctx } = await ouvre('Antor', schema, 1280, 4);
    await page.locator('circle.gx-genere').first().waitFor();
    await attendsPeint(page, etoilesTirees, COEURS);
    const peintes = await page.evaluate(etoilesTirees, null);
    await ctx.close();
    assert.ok(new Set(peintes.map((p: Any) => p.classe)).size >= 2, `des étoiles de classes différentes sont lues (${peintes.length} lues)`);
    const ecarts = peintes.map((p: Any) => ({ ...p, ecart: Math.max(...p.rgb.map((v: number, i: number) => Math.abs(v - COEURS[p.classe]![i]!))) }));
    assert.deepEqual(ecarts.filter((p: Any) => !(p.ecart <= 30)), [], 'chaque étoile tirée est peinte de la couleur de sa classe');
  };

  const ouverture = async (schema: 'light' | 'dark') => {
    {
      const { page, ctx } = await ouvre('Antor', schema, 1280);
      await systeme(page, 'Vael').waitFor();
      await page.locator('circle.gx-genere').first().waitFor();
      for (const nom of ['Port-Sel', 'Vael', 'Hesper', 'Station fantôme']) assert.equal(await dansLaCarte(page, nom), true, `${nom} est dans le cadre à l'ouverture`);
      for (const nom of ['Port-Sel', 'Vael', 'Hesper']) assert.equal(await systeme(page, nom).locator('text', { hasText: nom }).count(), 1, `le nom de ${nom} est écrit`);
      // the free colour #d8352a, its heart paled 60 % toward white (239, 174, 170), once the canvas is painted
      await attendsPeint(page, () => {
        const t = document.querySelector('g.gx-systeme[aria-label="Vael"] .gx-zone-touche')!.getBoundingClientRect();
        const c = document.querySelector('canvas.gx-fond') as HTMLCanvasElement, b = c.getBoundingClientRect();
        const d = c.getContext('2d')!.getImageData(Math.round(((t.x + t.width / 2 - b.x) * c.width) / b.width), Math.round(((t.y + t.height / 2 - b.y) * c.height) / b.height), 1, 1).data;
        return Math.abs(d[0]! - 239) <= 30 && Math.abs(d[1]! - 174) <= 30 && Math.abs(d[2]! - 170) <= 30;
      }, null);
      const [vael, port] = [await disque(page, 'Vael'), await disque(page, 'Port-Sel')];
      assert.ok(vael.r > port.r, `Vael (taille 1) est plus grand que Port-Sel (taille 0) : ${vael.r} / ${port.r}`);
      // carte-allure: the radius is `rayonSysteme(tailleDessin(t), k) × k` (the glows grow slower than the map): at the opening view it is
      // no longer the fixed 12 / 3 px, but the sizes stay in the ratio of their drawing scales (0.65 + 1.45 t: 2.1 for 1, 0.65 for 0).
      assert.ok(Math.abs(vael.r / port.r - 2.1 / 0.65) < 0.05, `les rayons suivent l'échelle de dessin des tailles : ${vael.r} / ${port.r}`);
      assert.ok(vael.r <= 12 && port.r >= 2, `rayons bornés : ${vael.r} / ${port.r}`);
      // read within a few levels
      const [rr, gg, bb] = vael.fond.match(/\d+/g)!.map(Number);
      assert.ok(Math.abs(rr - 239) <= 30 && Math.abs(gg - 174) <= 30 && Math.abs(bb - 170) <= 30, `la couleur libre gagne : ${vael.fond}`);
      assert.notEqual(port.fond, vael.fond);
      assert.match(port.classe ?? '', /^[MKGFAB]$/, 'la classe de Port-Sel est tirée de sa clé');
      // the drawn stars carry their class colour: not all one fill
      // carte-allure: the marks `circle.gx-genere` are invisible: the class colour lives in their `data-classe`
      const fonds = await page.locator('circle.gx-genere').evaluateAll((cs: Element[]) => new Set(cs.map((c) => c.getAttribute('data-classe'))).size);
      assert.ok(fonds >= 2, `les étoiles tirées ne sont pas toutes de la même couleur (${fonds})`);
      await peintesDeLeurClasse(schema);
      const rayons = await page.locator('circle.gx-genere').evaluateAll((cs: Element[]) => new Set(cs.map((c) => c.getAttribute('r'))).size);
      assert.ok(rayons >= 2, 'les étoiles tirées ne sont pas toutes de la même taille');
      const fondCarte = await page.locator('.gx-carte').evaluate((e: Element) => getComputedStyle(e).backgroundColor);
      if (schema === 'light') assert.notEqual(fondCarte, 'rgb(255, 255, 255)', 'plus de carte blanche en thème clair');
      else assert.notEqual(fondCarte, 'rgb(255, 255, 255)');
      const luminance = (rgb: string) => { const [r, g, b] = rgb.match(/\d+/g)!.map(Number); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      if (schema === 'dark') assert.ok(luminance(fondCarte) < 100, `fond sombre en thème sombre : ${fondCarte}`);
      assert.equal(await page.getByText('Le ciel est vide ici.').count(), 0);
      // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
      await page.screenshot({ path: `${SHOTS}/1280-${schema}.png`, fullPage: false });
      await ctx.close();
    }
  };
  it("light : la carte s'ouvre sur toute la zone connue avec les noms ; deux systèmes définis diffèrent par la taille et la couleur ; le fond suit le thème", () => ouverture('light'));
  it("dark : la carte s'ouvre sur toute la zone connue avec les noms ; deux systèmes définis diffèrent par la taille et la couleur ; le fond suit le thème", () => ouverture('dark'));

  it('à 390 px : Léa voit toute la zone qu\'elle lit dans le cadre, sans débordement, et aucune trace de la station secrète', async () => {
    const { page, ctx } = await ouvre('Léa', 'light', 390);
    await systeme(page, 'Vael').waitFor();
    for (const nom of ['Port-Sel', 'Vael', 'Hesper']) assert.equal(await dansLaCarte(page, nom), true, `${nom} est dans le cadre à 390 px`);
    assert.equal(await systeme(page, 'Station fantôme').count(), 0);
    assert.equal(await page.getByText('Station fantôme').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'aucun débordement horizontal');
    // carte-allure: the radius follows the zoom of the fit: smaller on a phone than the 12 px of the largest star, never 0
    const r390 = (await disque(page, 'Vael')).r;
    assert.ok(r390 > 3 && r390 <= 12, `rayon de Vael à 390 px : ${r390}`);
    await page.screenshot({ path: `${SHOTS}/390-lea.png`, fullPage: false });
    await ctx.close();
  });

  it('une galaxie sans système lu ni étoile affiche « Le ciel est vide ici. » au lieu de la grille', async () => {
    const vide = join(mkdtempSync(join(tmpdir(), 'kanevas-gxr-vide-')), 'k.db');
    const srv2 = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: vide });
    try {
      const a = await connecte(browser, srv2.base, 'Antor');
      const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
      const E = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
      const cartes = (await (await a.page.request.get(`/api/univers/${E}/cartes`)).json()) as Any;
      const ad = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
      const db = new Database(vide);
      try {
        db.pragma('foreign_keys = OFF');
        db.prepare('DELETE FROM swn_routes').run();
        db.prepare('DELETE FROM swn_zones').run();
        db.prepare('DELETE FROM swn_systemes').run();
        db.prepare('UPDATE swn_galaxies SET densite_defaut = 0').run();
      } finally { db.close(); }
      const page = await a.ctx.newPage();
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(ad);
      await page.getByText('Le ciel est vide ici.').waitFor();
      assert.equal(await page.locator('g.gx-systeme').count(), 0);
      assert.equal(await page.locator('circle.gx-genere').count(), 0);
      assert.equal(await page.locator('rect.gx-zone-connue').count(), 0, 'pas de grille sur un ciel vide');
      await page.screenshot({ path: `${SHOTS}/ciel-vide.png`, fullPage: false });
      await a.ctx.close();
    } finally { srv2.stop(); }
  });
});
