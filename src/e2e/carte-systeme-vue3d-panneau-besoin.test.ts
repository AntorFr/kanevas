// ecrans: cartes
// Browser test of E-23 « System », the panel of a body, from the need of `kanevas-vue3d-panneau` (the fiche's « Livre » and
// criterion, docs/ecrans.md, docs/parcours.md P-22 step 1): the panel shows the 3D view of a planet and of a moon, the photograph
// while it loads or without WebGL2, a moon before its planet, one WebGL context for the page, a still picture under reduced
// motion, a phone. Screenshots go to /tmp/cap-vue3d-panneau-besoin (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { attendre, connecteEdition, playwright, skipBrowser, startServer, withStartupLock, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-vue3d-panneau-besoin';
const SYS = { q: 70, r: 61 };
const ANNEAU = JSON.stringify({ graine: 3, anneau: true });

const SANS_WEBGL2 = () => {
  const g = HTMLCanvasElement.prototype.getContext;
  (HTMLCanvasElement.prototype as Any).getContext = function (this: HTMLCanvasElement, t: string, ...a: Any[]) {
    return t === 'webgl2' ? null : (g as Any).call(this, t, ...a);
  };
};
const COMPTE_CONTEXTES = () => {
  const g = HTMLCanvasElement.prototype.getContext;
  (window as Any).__ctx = 0;
  (HTMLCanvasElement.prototype as Any).getContext = function (this: HTMLCanvasElement, t: string, ...a: Any[]) {
    const c = (g as Any).call(this, t, ...a);
    if (t === 'webgl2' && c) (window as Any).__ctx++;
    return c;
  };
};

/** The panel's 3D canvas shrunk to w × h cells of luminance (0–255). */
async function cellules(page: Any, nom: string, w = 160, h = 120): Promise<number[]> {
  const toile = await page.getByRole('region', { name: 'Corps sélectionné' }).getByRole('img', { name: nom }).elementHandle();
  return page.evaluate(([c, ww, hh]: Any[]) => {
    const o = document.createElement('canvas');
    o.width = ww;
    o.height = hh;
    const x = o.getContext('2d')!;
    x.drawImage(c, 0, 0, ww, hh);
    const d = x.getImageData(0, 0, ww, hh).data;
    const out: number[] = [];
    for (let i = 0; i < d.length; i += 4) out.push(0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!);
    return out;
  }, [toile, w, h]);
}
/** The cells of the bottom right quarter of a 160 × 120 picture that are lit. */
const quartBasDroit = (a: number[], seuil = 40) => {
  let n = 0;
  for (let y = 60; y < 120; y++) for (let x = 80; x < 160; x++) if (a[y * 160 + x]! > seuil) n++;
  return n;
};

describe('E-23 le panneau d’un corps montre la vue 3D (kanevas-vue3d-panneau)', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const adr = (cle: string) => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${SYS.q}/${SYS.r}/astre/${cle}`;
  const ouvrir = async (cle: string, o: { largeur?: number; avant?: (p: Any) => Promise<void>; mouvementReduit?: boolean } = {}) => {
    const c = await connecteEdition(browser, srv.base, 'Léa');
    await c.page.setViewportSize({ width: o.largeur ?? 1280, height: 800 });
    if (o.mouvementReduit !== false) await c.page.emulateMedia({ reducedMotion: 'reduce' });
    if (o.avant) await o.avant(c.page);
    await c.page.goto(adr(cle));
    await c.page.getByRole('region', { name: 'Corps sélectionné' }).waitFor();
    return c;
  };
  const panneau = (page: Any) => page.getByRole('region', { name: 'Corps sélectionné' });
  /** The 3D canvas of the panel, once it is drawn and opaque, and the picture no longer changes. */
  const vue3d = async (page: Any, nom: string) => {
    const toile = panneau(page).getByRole('img', { name: nom });
    await toile.waitFor({ timeout: 60000 });
    await page.waitForFunction((n: string) => {
      const c = [...document.querySelectorAll('canvas')].find((e) => (e.getAttribute('aria-label') ?? '').startsWith(n));
      return !!c && getComputedStyle(c).opacity === '1';
    }, nom, { timeout: 60000 });
    // The same picture at three polls running: the sharp maps are in and the gesture is drawn.
    await page.evaluate(() => { (window as Any).__vp = { s: -1, n: 0 }; });
    await page.waitForFunction((n: string) => {
      const c = [...document.querySelectorAll('canvas')].find((e) => (e.getAttribute('aria-label') ?? '').startsWith(n)) as HTMLCanvasElement | undefined;
      if (!c) return false;
      const o = document.createElement('canvas');
      o.width = 160; o.height = 120;
      const x = o.getContext('2d')!;
      x.drawImage(c, 0, 0, 160, 120);
      const d = x.getImageData(0, 0, 160, 120).data;
      let h = 0;
      for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i]! + d[i + 1]! * 7 + d[i + 2]! * 13) >>> 0;
      const w = window as Any;
      w.__vp = { s: h, n: w.__vp.s === h ? w.__vp.n + 1 : 0 };
      return w.__vp.n >= 2;
    }, nom, { polling: 500, timeout: 60000 });
    return toile;
  };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-v3d-besoin-')), 'k.db');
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
      const s = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)")
        .run(gid, univers, 'vp-sys', 'Panneau-3D', SYS.q, SYS.r).lastInsertRowid as number;
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille, aspect) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
      ast.run(s, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil-p', 0, 0, 0.5, '{}');
      const g = ast.run(s, 'geante', 'planete', null, 0, 'gazeuse', 'Géante-p', 3, 4, 0.6, ANNEAU).lastInsertRowid as number;
      ast.run(s, 'tellus', 'planete', null, 0, 'tellurique', 'Tellus-p', 1, 9, 0.3, '{}');
      const b = ast.run(s, 'bizarre', 'planete', null, 0, 'anomalie', 'Anomalie-p', 5, 6, 0.3, '{}').lastInsertRowid as number;
      ast.run(s, 'comete', 'comete', null, 0, 'comete', 'Comète-p', 6, 1, 0.3, '{}');
      // Hour 8: the moon is lit from the start. The same moon (same orbit, hour, size) of an anomaly, which has no 3D view, is alone.
      ast.run(s, 'lune-devant', 'lune', g, 0, 'rocheux', 'Lune-devant', 1, 8, 0.15, '{}');
      ast.run(s, 'lune-seule', 'lune', b, 0, 'rocheux', 'Lune-seule', 1, 8, 0.15, '{}');
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('E-23 clic sur une planète : la photo d’abord, puis la vue 3D dans le cadre du panneau, sans alerte', async () => {
    const { page, ctx } = await ouvrir('geante');
    try {
      const photo = panneau(page).getByRole('img', { name: 'Illustration de Géante-p, Gazeuse' });
      await photo.waitFor();
      const toile = await vue3d(page, 'Vue 3D de Géante-p, Gazeuse');
      assert.equal(await toile.count(), 1);
      assert.equal(await photo.count(), 1, 'la photo reste dessous');
      const cadre = await photo.boundingBox();
      const t = await toile.boundingBox();
      assert.ok(Math.abs(t.width - cadre.width) < 3 && Math.abs(t.height - cadre.height) < 3, 'la 3D prend le cadre de la photo');
      assert.ok((await cellules(page, 'Vue 3D de Géante-p, Gazeuse')).some((v) => v > 40), 'la toile montre un corps éclairé');
      assert.equal(await panneau(page).getByText('Illustration indisponible.').count(), 0);
      assert.equal(await panneau(page).getByRole('button', { name: 'Voir en 3D' }).count(), 1, '« Voir en 3D » reste');
      await page.screenshot({ path: `${SHOTS}/planete.png` });
    } finally { await ctx.close(); }
  });

  it('E-23 une étoile, une comète, une anomalie gardent leur photo : pas de vue 3D dans le panneau', async () => {
    const { page, ctx } = await ouvrir('soleil');
    try {
      for (const [cle, nom] of [['soleil', 'Illustration de Soleil-p'], ['comete', 'Illustration de Comète-p'], ['bizarre', 'Illustration de Anomalie-p']] as const) {
        await page.goto(adr(cle));
        await panneau(page).getByRole('img', { name: new RegExp(`^${nom}`) }).waitFor();
        await attendre(page);
        assert.equal(await panneau(page).getByRole('img', { name: /^Vue 3D de/ }).count(), 0, cle);
      }
    } finally { await ctx.close(); }
  });

  it('E-23 sans WebGL2 : la photo seule, aucune toile 3D, aucune alerte', async () => {
    const { page, ctx } = await ouvrir('geante', { avant: (p) => p.addInitScript(SANS_WEBGL2) });
    try {
      await panneau(page).getByRole('img', { name: 'Illustration de Géante-p, Gazeuse' }).waitFor();
      await attendre(page);
      assert.equal(await panneau(page).getByRole('img', { name: /^Vue 3D de/ }).count(), 0);
      assert.equal(await panneau(page).getByText('Illustration indisponible.').count(), 0);
      assert.equal(await page.getByRole('alert').count(), 0);
      assert.equal(await panneau(page).getByRole('img', { name: 'Illustration de Géante-p, Gazeuse' }).isVisible(), true);
      await page.screenshot({ path: `${SHOTS}/sans-webgl2.png` });
    } finally { await ctx.close(); }
  });

  it('E-23 une lune se montre devant sa planète : le quart bas droit s’emplit bien plus que celui d’une lune restée seule', async () => {
    const avec = await ouvrir('lune-devant');
    let plein = 0;
    try {
      await vue3d(avec.page, 'Vue 3D de Lune-devant');
      plein = quartBasDroit(await cellules(avec.page, 'Vue 3D de Lune-devant'));
      await avec.page.screenshot({ path: `${SHOTS}/lune-devant.png` });
    } finally { await avec.ctx.close(); }
    const seule = await ouvrir('lune-seule');
    let vide = 0;
    try {
      await vue3d(seule.page, 'Vue 3D de Lune-seule');
      vide = quartBasDroit(await cellules(seule.page, 'Vue 3D de Lune-seule'));
      await seule.page.screenshot({ path: `${SHOTS}/lune-seule.png` });
    } finally { await seule.ctx.close(); }
    // The moon alone already lights part of the quarter (its own lower right edge); the planet behind it must add a lot.
    assert.ok(plein >= vide + 1000, `la planète emplit le quart bas droit derrière sa lune (${plein} cellules claires avec, ${vide} sans, sur 4800)`);
  });

  it('E-23 cinq corps l’un après l’autre par la carte du système : un seul contexte WebGL2 pour la page', async () => {
    const { page, ctx } = await ouvrir('geante', { avant: (p) => p.addInitScript(COMPTE_CONTEXTES) });
    try {
      await vue3d(page, 'Vue 3D de Géante-p, Gazeuse');
      for (const [cle, nom] of [['tellus', 'Vue 3D de Tellus-p, Tellurique'], ['lune-devant', 'Vue 3D de Lune-devant'], ['geante', 'Vue 3D de Géante-p, Gazeuse'], ['tellus', 'Vue 3D de Tellus-p, Tellurique']] as const) {
        await page.goto(adr(cle));
        await vue3d(page, nom);
      }
      assert.equal(await page.evaluate(() => (window as Any).__ctx), 1, 'contextes WebGL2 créés en cinq corps');
    } finally { await ctx.close(); }
  });

  it('E-23 un clic sur la toile n’ouvre rien ; « Voir en 3D » ouvre le dialogue, qui se ferme', async () => {
    const { page, ctx } = await ouvrir('geante');
    try {
      const toile = await vue3d(page, 'Vue 3D de Géante-p, Gazeuse');
      await toile.click();
      await attendre(page);
      assert.equal(await page.getByRole('dialog').count(), 0, 'le clic sur la toile n’ouvre aucune fenêtre');
      await panneau(page).getByRole('button', { name: 'Voir en 3D' }).click();
      await page.getByRole('dialog').waitFor();
      await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
      await page.getByRole('dialog').waitFor({ state: 'detached' });
      await vue3d(page, 'Vue 3D de Géante-p, Gazeuse');
    } finally { await ctx.close(); }
  });

  it('E-23 mouvement réduit : une image fixe qui ne tourne pas seule ; un glisser horizontal la fait tourner', async () => {
    const { page, ctx } = await ouvrir('geante');
    try {
      const nom = 'Vue 3D de Géante-p, Gazeuse';
      const toile = await vue3d(page, nom);
      const a = await cellules(page, nom);
      await page.evaluate('new Promise((fin) => { let n = 0; const f = () => { if (++n >= 120) fin(); else requestAnimationFrame(f); }; f(); })');
      const b = await cellules(page, nom);
      assert.equal(b.join(), a.join(), 'rien ne bouge seul');
      const r = await toile.boundingBox();
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await page.mouse.down();
      await page.mouse.move(r.x + r.width / 2 + 120, r.y + r.height / 2, { steps: 8 });
      await page.mouse.up();
      await page.waitForFunction(([n, avant]: Any[]) => {
        const c = [...document.querySelectorAll('canvas')].find((e) => (e.getAttribute('aria-label') ?? '').startsWith(n)) as HTMLCanvasElement;
        const o = document.createElement('canvas');
        o.width = 160; o.height = 120;
        const x = o.getContext('2d')!;
        x.drawImage(c, 0, 0, 160, 120);
        const d = x.getImageData(0, 0, 160, 120).data;
        const out: number[] = [];
        for (let i = 0; i < d.length; i += 4) out.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
        return out.join() !== avant;
      }, [nom, a.join()], { timeout: 20000 });
    } finally { await ctx.close(); }
  });

  it('E-23 390 px : le cadre tient dans la largeur, la toile laisse défiler verticalement (pan-y)', async () => {
    const { page, ctx } = await ouvrir('geante', { largeur: 390 });
    try {
      const toile = await vue3d(page, 'Vue 3D de Géante-p, Gazeuse');
      const t = await toile.boundingBox();
      assert.ok(t.x >= 0 && t.x + t.width <= 390, `la toile tient dans 390 px (${t.x} + ${t.width})`);
      assert.equal(await toile.evaluate((e: Element) => getComputedStyle(e).touchAction), 'pan-y');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= 390), true, 'pas de défilement horizontal de la page');
      await page.screenshot({ path: `${SHOTS}/390.png` });
    } finally { await ctx.close(); }
  });
});
