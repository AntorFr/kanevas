// ecrans: cartes
// Browser test of the 3D view in a body's panel (kanevas-vue3d-panneau-cadre, AD-vue3d-1 to 3, E-23 System panel): the frame shows the
// photograph, then the 3D view over it; one WebGL2 context for the page whatever the bodies and the dialog; still under reduced motion;
// no drawing while the canvas is out of sight; no WebGL2: the photograph alone; a phone; a moon in front of its planet.
// WebGL2 runs on SwiftShader; `getContext('webgl2')` and the draw calls are counted by an init script. Screenshots: /tmp/cap-panneau-3d.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecteEdition, playwright, skipBrowser, startServer, withStartupLock, type Any, type Server } from './harnais.test.ts';
import { revenirAuContenu } from './fixtures/aides-systeme.ts';

const SHOTS = '/tmp/cap-panneau-3d';
const TOUT = { q: 64, r: 61 };
const DEVANT = { q: 68, r: 61 };
const ANNEAU = JSON.stringify({ graine: 3, anneau: true });
const TOILE = '.cs-panneau .cs-illustration canvas[role="img"]';

/** Waits for `n` frames of the page (its own clock, not a duration): the drawing loop has had `n` chances to run. */
async function images(page: Any, n: number): Promise<void> {
  await page.evaluate(async (k: number) => {
    for (let i = 0; i < k; i++) await new Promise((r) => requestAnimationFrame(r));
  }, n);
}

/** Counts the `webgl2` contexts asked and the draw calls, from the page's start (`window.__gl`). */
function compteur() {
  const w = window as unknown as { __gl: { contextes: number; dessins: number } };
  w.__gl = { contextes: 0, dessins: 0 };
  const avant = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...reste: unknown[]) {
    const c = (avant as (...a: unknown[]) => unknown).call(this, type, ...reste);
    if (type === 'webgl2' && c) w.__gl.contextes++;
    return c;
  } as typeof avant;
  for (const nom of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'] as const) {
    const f = WebGL2RenderingContext.prototype[nom] as (...a: unknown[]) => unknown;
    (WebGL2RenderingContext.prototype as unknown as Record<string, unknown>)[nom] = function (this: WebGL2RenderingContext, ...a: unknown[]) {
      w.__gl.dessins++;
      return f.apply(this, a);
    };
  }
}

/** The panel's canvas shrunk to 160 × 120 cells of luminance, read through a 2D canvas. */
async function cellules(page: Any, selecteur = TOILE): Promise<number[]> {
  return page.evaluate((sel: string) => {
    const c = document.querySelector(sel) as HTMLCanvasElement;
    const o = document.createElement('canvas');
    o.width = 160;
    o.height = 120;
    const x = o.getContext('2d')!;
    x.drawImage(c, 0, 0, 160, 120);
    const d = x.getImageData(0, 0, 160, 120).data;
    const out: number[] = [];
    for (let i = 0; i < d.length; i += 4) out.push(0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!);
    return out;
  }, selecteur);
}
const ecart = (a: number[], b: number[]) => a.reduce((t, v, i) => t + Math.abs(v - b[i]!), 0) / a.length;
const claires = (a: number[], seuil = 40) => a.filter((v) => v > seuil).length;
const quartBas = (c: number[]) => claires(c.filter((_, i) => i % 160 >= 80 && Math.floor(i / 160) >= 60));
const gl = (page: Any) => page.evaluate(() => (window as unknown as { __gl: { contextes: number; dessins: number } }).__gl);

describe('carte-panneau la vue 3D dans le panneau d’un astre', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const adr = (o: { q: number; r: number }, cle: string) => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${o.q}/${o.r}/astre/${cle}`;
  const ouvrir = async (url: string, o: { l?: number; h?: number; calme?: boolean; avant?: (p: Any) => Promise<void> } = {}) => {
    const c = await connecteEdition(browser, srv.base, 'Léa');
    await c.page.setViewportSize({ width: o.l ?? 1280, height: o.h ?? 800 });
    await c.page.emulateMedia({ reducedMotion: o.calme === false ? 'no-preference' : 'reduce' });
    await c.page.addInitScript(compteur);
    if (o.avant) await o.avant(c.page);
    await c.page.goto(url);
    await c.page.getByRole('region', { name: 'Corps sélectionné' }).waitFor();
    return c;
  };
  const panneau = (page: Any) => page.getByRole('region', { name: 'Corps sélectionné' });
  /** The 3D view is in, and faded in. */
  const vue3d = async (page: Any, nom: string) => {
    const t = panneau(page).getByRole('img', { name: nom });
    await t.waitFor({ timeout: 60000 });
    await page.waitForFunction((sel: string) => {
      const c = document.querySelector(sel) as HTMLElement | null;
      return !!c && getComputedStyle(c).opacity === '1';
    }, TOILE, { timeout: 60000 });
    return t;
  };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-p3d-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await withStartupLock(() => playwright.chromium.launch({ args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));
    const a = await connecteEdition(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    await a.ctx.close();
    const db = new Database(dbPath);
    try {
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)");
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille, aspect) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
      const s0 = sys.run(gid, univers, 'p3-tout', 'Panneau-3d', TOUT.q, TOUT.r).lastInsertRowid as number;
      ast.run(s0, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil-3d', 0, 0, 0.5, '{}');
      const g0 = ast.run(s0, 'geante', 'planete', null, 0, 'gazeuse', 'Géante-3d', 3, 4, 0.6, ANNEAU).lastInsertRowid as number;
      ast.run(s0, 'lune-a', 'lune', g0, 0, 'rocheux', 'Lune-a', 1, 2, 0.15, '{}');
      ast.run(s0, 'lune-b', 'lune', g0, 0, 'glace', 'Lune-b', 2, 8, 0.12, '{}');
      ast.run(s0, 'tellus', 'planete', null, 0, 'tellurique', 'Tellus-3d', 1, 9, 0.3, '{}');
      ast.run(s0, 'braise', 'planete', null, 0, 'lave', 'Braise-3d', 2, 5, 0.3, '{}');
      ast.run(s0, 'comete', 'comete', null, 0, 'comete', 'Comète-3d', 6, 1, 0.3, '{}');
      // The moon before its planet, and the same moon of a body that is no planet's kind (same orbit, same hour 8: lit from the start).
      const s1 = sys.run(gid, univers, 'p3-devant', 'Panneau-3d-bis', DEVANT.q, DEVANT.r).lastInsertRowid as number;
      ast.run(s1, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil-3d', 0, 0, 0.5, '{}');
      const g1 = ast.run(s1, 'geante', 'planete', null, 0, 'gazeuse', 'Géante-3d', 3, 4, 0.6, ANNEAU).lastInsertRowid as number;
      const b1 = ast.run(s1, 'bizarre', 'planete', null, 0, 'anomalie', 'Anomalie-3d', 5, 6, 0.3, '{}').lastInsertRowid as number;
      ast.run(s1, 'lune-devant', 'lune', g1, 0, 'rocheux', 'Lune-devant', 1, 8, 0.15, '{}');
      ast.run(s1, 'lune-seule', 'lune', b1, 0, 'rocheux', 'Lune-seule', 1, 8, 0.15, '{}');
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('au clic sur une planète : la photo d’abord, puis la vue 3D visible dans le cadre', async () => {
    const { page, ctx } = await ouvrir(adr(TOUT, 'soleil'), { calme: false });
    try {
      await panneau(page).getByRole('button', { name: 'Géante-3d' }).click();
      await page.locator('.cs-panneau .cs-illustration img.cs-net').waitFor({ timeout: 60000 });
      const t = await vue3d(page, 'Vue 3D de Géante-3d, Gazeuse');
      assert.equal(await t.count(), 1);
      assert.equal(await page.locator('.cs-panneau .cs-illustration').getAttribute('aria-label'), 'Illustration de Géante-3d, Gazeuse', 'le cadre garde le nom de la photo');
      assert.ok(await t.isVisible());
      const dans = await page.evaluate((sel: string) => {
        const c = document.querySelector(sel)!.getBoundingClientRect();
        const f = document.querySelector('.cs-panneau .cs-illustration')!.getBoundingClientRect();
        return c.left >= f.left - 1 && c.right <= f.right + 1 && c.top >= f.top - 1 && c.bottom <= f.bottom + 1 && c.width > 100;
      }, TOILE);
      assert.ok(dans, 'la toile est dans le cadre');
      assert.equal(await panneau(page).getByRole('alert').count(), 0);
      await page.screenshot({ path: `${SHOTS}/panneau.png` });
    } finally { await ctx.close(); }
  });

  it('cinq corps l’un après l’autre, « Voir en 3D » ouvert puis fermé : un seul contexte webgl2, la toile revenue dans le cadre', async () => {
    const { page, ctx } = await ouvrir(adr(TOUT, 'soleil'));
    try {
      await panneau(page).getByRole('button', { name: 'Géante-3d' }).click();
      await vue3d(page, 'Vue 3D de Géante-3d, Gazeuse');
      await panneau(page).getByRole('button', { name: 'Lune-a' }).click();
      await vue3d(page, 'Vue 3D de Lune-a, Lune · Rocheux');
      // On to the others by the list of the system's bodies: the page is never reloaded.
      const liste = page.getByRole('list', { name: 'Corps du système' });
      for (const [nom, vue] of [['Lune-b', 'Lune-b, Lune · Glace'], ['Tellus-3d', 'Tellus-3d, Tellurique'], ['Braise-3d', 'Braise-3d, Lave']]) {
        await revenirAuContenu(page);
        await liste.getByRole('button', { name: new RegExp(nom) }).click();
        await vue3d(page, `Vue 3D de ${vue}`);
      }
      await page.getByRole('button', { name: 'Voir en 3D' }).click();
      await page.getByText('Glisser pour tourner autour', { exact: false }).waitFor({ timeout: 60000 });
      assert.equal(await page.locator('.cs-3d canvas').count(), 1, 'la toile est dans le dialogue');
      assert.equal(await page.locator(TOILE).count(), 0, 'et plus dans le panneau');
      assert.equal((await gl(page)).contextes, 1, 'un seul contexte pendant le dialogue');
      await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
      await vue3d(page, 'Vue 3D de Braise-3d, Lave');
      assert.equal(await page.locator('.cs-3d canvas').count(), 0);
      assert.equal(await page.locator(TOILE).count(), 1, 'la toile est revenue dans le cadre du panneau');
      assert.equal((await gl(page)).contextes, 1, 'un seul contexte webgl2 pour toute la page');
    } finally { await ctx.close(); }
  });

  it('mouvement réduit : l’image reste fixe ; sans, rien n’est dessiné hors de vue, et l’on dessine de nouveau au retour', async () => {
    const fixe = await ouvrir(adr(TOUT, 'geante'));
    try {
      await vue3d(fixe.page, 'Vue 3D de Géante-3d, Gazeuse');
      await images(fixe.page, 94);
      const a = await cellules(fixe.page);
      await images(fixe.page, 62);
      const b = await cellules(fixe.page);
      assert.equal(ecart(a, b), 0, 'deux captures à 1 s d’écart sont identiques');
      assert.ok(claires(a) > 50, 'et ce n’est pas du noir');
      // The arrows turn when the canvas has the focus, and the image is redrawn once (still under reduced motion).
      await fixe.page.locator(TOILE).focus();
      for (let i = 0; i < 6; i++) await fixe.page.keyboard.press('ArrowRight');
      await images(fixe.page, 50);
      assert.ok(ecart(a, await cellules(fixe.page)) > 0.3, 'les flèches tournent');
    } finally { await fixe.ctx.close(); }
    const { page, ctx } = await ouvrir(adr(TOUT, 'geante'), { l: 390, h: 780, calme: false });
    try {
      await vue3d(page, 'Vue 3D de Géante-3d, Gazeuse');
      const n0 = (await gl(page)).dessins;
      await images(page, 62);
      assert.ok((await gl(page)).dessins > n0, 'en vue, la boucle dessine');
      const defiler = (haut: boolean) => page.evaluate(([sel, h]: [string, boolean]) => {
        for (let e: HTMLElement | null = document.querySelector(sel); e; e = e.parentElement) {
          if (e.scrollHeight > e.clientHeight + 4) e.scrollTop = h ? 0 : e.scrollHeight;
        }
        if (!h) window.scrollTo(0, document.documentElement.scrollHeight);
        else window.scrollTo(0, 0);
      }, [TOILE, haut] as [string, boolean]);
      await page.evaluate((sel: string) => {
        const vide = document.createElement('div');
        vide.style.cssText = 'flex: none; height: 2000px';
        document.querySelector(sel)!.closest('aside')!.appendChild(vide);
      }, TOILE);
      await defiler(false);
      // under a surface the page never scrolls: the panel does; room is added below so the canvas can leave what it shows
      await page.waitForFunction((sel: string) => {
        const e = document.querySelector(sel)!;
        const r = e.getBoundingClientRect(), a = e.closest('aside')!.getBoundingClientRect();
        return r.bottom <= a.top || r.top >= Math.min(a.bottom, innerHeight);
      }, TOILE, { timeout: 10000 });
      await images(page, 31);
      const n1 = (await gl(page)).dessins;
      await images(page, 62);
      assert.equal((await gl(page)).dessins, n1, 'défilé hors de vue, aucun dessin pendant 1 s');
      await defiler(true);
      await page.waitForFunction((n: number) => (window as unknown as { __gl: { dessins: number } }).__gl.dessins > n, n1, { timeout: 10000 });
    } finally { await ctx.close(); }
  });

  it('sans WebGL2 : la photo seule, aucune toile visible, aucune alerte', async () => {
    const { page, ctx } = await ouvrir(adr(TOUT, 'geante'), {
      avant: async (p) => {
        await p.addInitScript(() => {
          const avant = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...reste: unknown[]) {
            return type === 'webgl2' ? null : (avant as (...a: unknown[]) => unknown).call(this, type, ...reste);
          } as typeof avant;
        });
      },
    });
    try {
      await page.locator('.cs-panneau .cs-illustration img.cs-net.pret').waitFor({ timeout: 60000 });
      await images(page, 94);
      assert.equal(await page.locator('.cs-panneau canvas:visible').count(), 0, 'aucune toile visible');
      assert.equal(await panneau(page).getByRole('alert').count(), 0, 'aucune alerte');
      assert.equal(await panneau(page).getByRole('status').count(), 0, 'aucun message');
      assert.equal(await panneau(page).getByRole('button', { name: 'Voir en 3D' }).count(), 1);
    } finally { await ctx.close(); }
  });

  it('390 px : le cadre tient dans la largeur, un glisser horizontal tourne, un glisser vertical fait défiler le panneau', async () => {
    const { page, ctx } = await ouvrir(adr(TOUT, 'geante'), { l: 390, h: 780 });
    try {
      await vue3d(page, 'Vue 3D de Géante-3d, Gazeuse');
      await images(page, 62);
      const f = await page.locator('.cs-panneau .cs-illustration').boundingBox();
      assert.ok(f.x >= 0 && f.x + f.width <= 391, `le cadre dans la largeur (${JSON.stringify(f)})`);
      await page.screenshot({ path: `${SHOTS}/390.png` });
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
      const geste = async (dx: number, dy: number) => {
        const b = await page.locator(TOILE).boundingBox();
        const x0 = Math.round(b.x + b.width / 2);
        const y0 = Math.round(b.y + b.height / 2);
        const toucher = (type: string, k: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x0 + (dx * k) / 10, y: y0 + (dy * k) / 10, id: 1 }] });
        await toucher('touchStart', 0);
        for (let k = 1; k <= 10; k++) { await toucher('touchMove', k); await images(page, 1); }
        await toucher('touchEnd', 10);
      };
      const avant = await cellules(page);
      await geste(-120, 0);
      await images(page, 50);
      assert.ok(ecart(avant, await cellules(page)) > 0.5, 'un glisser horizontal change l’image');
      const haut = () => page.evaluate((sel: string) => document.querySelector(sel)!.getBoundingClientRect().top, TOILE);
      const y0 = await haut();
      await geste(0, -200);
      await images(page, 50);
      assert.ok((await haut()) < y0 - 50, `un glisser vertical fait défiler le panneau (${y0} → ${await haut()})`);
    } finally { await ctx.close(); }
  });

  it('une lune rocheuse de la planète à anneau : le quart bas droit plein de sa planète, de la lune seule non', async () => {
    const vue = async (cle: string, nom: string) => {
      const { page, ctx } = await ouvrir(adr(DEVANT, cle));
      try {
        await vue3d(page, nom);
        await images(page, 94);
        await page.screenshot({ path: `${SHOTS}/${cle}.png` });
        return await cellules(page);
      } finally { await ctx.close(); }
    };
    const devant = await vue('lune-devant', 'Vue 3D de Lune-devant, Lune · Rocheux');
    const seule = await vue('lune-seule', 'Vue 3D de Lune-seule, Lune · Rocheux');
    assert.ok(quartBas(devant) >= 3 * Math.max(1, quartBas(seule)), `quart bas droit : ${quartBas(devant)} cellules claires contre ${quartBas(seule)}`);
  });
});
