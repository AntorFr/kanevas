// ecrans: cartes
// Browser test of the 3D view of a planet or a moon (carte-allure), written from docs/ecrans.md (« System, the 3D view of a
// planet or a moon »): « Voir en 3D » offered to a planet's kind only, the body painted on its sky, a drag turns round it,
// « Recentrer » and the keyboard, « Voir la photo » back, the moons round their planet, a phone, a browser without WebGL2.
// WebGL2 runs on SwiftShader (the flags below); motion is reduced so that the picture stands still between gestures.
// Screenshots go to /tmp/cap-carte-3d (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecteEdition, playwright, skipBrowser, startServer, withStartupLock, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-carte-3d';
const AVEC = { q: 64, r: 61 };
const SANS = { q: 66, r: 61 };
const DEVANT = { q: 68, r: 61 };
const ANNEAU = JSON.stringify({ graine: 3, anneau: true });

/** The canvas shrunk to 160 × 120 cells of luminance (0–255), read through a 2D canvas (the 3D one keeps its buffer). */
async function cellules(page: Any, largeur = 160, hauteur = 120): Promise<number[]> {
  return page.evaluate(([w, h]: number[]) => {
    const c = document.querySelector('.cs-3d canvas') as HTMLCanvasElement;
    const o = document.createElement('canvas');
    o.width = w!;
    o.height = h!;
    const x = o.getContext('2d')!;
    x.drawImage(c, 0, 0, w!, h!);
    const d = x.getImageData(0, 0, w!, h!).data;
    const out: number[] = [];
    for (let i = 0; i < d.length; i += 4) out.push(0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!);
    return out;
  }, [largeur, hauteur]);
}
const ecart = (a: number[], b: number[]) => a.reduce((t, v, i) => t + Math.abs(v - b[i]!), 0) / a.length;
const differentes = (a: number[], b: number[], seuil = 25) => a.filter((v, i) => Math.abs(v - b[i]!) > seuil).length;
const claires = (a: number[], seuil = 40) => a.filter((v) => v > seuil).length;

/** Counts the jobs the page's render worker still owes, in `window.__travaux` (one answer per job, `rendu-fond.ts`). */
function compterTravaux() {
  const w = window as unknown as { __travaux: number };
  w.__travaux = 0;
  const suivis = new WeakSet<Worker>();
  const envoyer = Worker.prototype.postMessage as (...a: unknown[]) => void;
  Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) {
    if (!suivis.has(this)) {
      suivis.add(this);
      this.addEventListener('message', () => { w.__travaux -= 1; });
    }
    w.__travaux += 1;
    envoyer.apply(this, args);
  } as Worker['postMessage'];
}

/**
 * The picture once it no longer changes (the sharp maps in, the gesture drawn): the render worker owes nothing (else the
 * preview could stand still and be taken for the picture), then the same at three polls running.
 */
async function posee(page: Any): Promise<number[]> {
  await page.waitForFunction(() => (window as unknown as { __travaux: number }).__travaux === 0, undefined, { timeout: 60000 });
  await page.evaluate(() => { (window as unknown as { __v3d: unknown }).__v3d = { s: -1, n: 0 }; });
  await page.waitForFunction(() => {
    const c = document.querySelector('.cs-3d canvas') as HTMLCanvasElement | null;
    const w = window as unknown as { __travaux: number; __v3d: { s: number; n: number } };
    if (!c || w.__travaux !== 0) {
      w.__v3d = { s: -1, n: 0 };
      return false;
    }
    const o = document.createElement('canvas');
    o.width = 160;
    o.height = 120;
    const x = o.getContext('2d')!;
    x.drawImage(c, 0, 0, 160, 120);
    const d = x.getImageData(0, 0, 160, 120).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s = (s * 31 + d[i]! + d[i + 1]! * 7 + d[i + 2]! * 13) >>> 0;
    w.__v3d = { s, n: w.__v3d.s === s ? w.__v3d.n + 1 : 0 };
    return w.__v3d.n >= 2;
  }, undefined, { polling: 500, timeout: 30000 });
  return cellules(page);
}

describe('carte-allure la vue 3D d’une planète', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const adr = (o: { q: number; r: number }, cle: string) => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${o.q}/${o.r}/astre/${cle}`;
  const ouvrir = async (url: string, largeur = 1280, hauteur = 800, avant?: (p: Any) => Promise<void>) => {
    const c = await connecteEdition(browser, srv.base, 'Léa');
    await c.page.setViewportSize({ width: largeur, height: hauteur });
    await c.page.emulateMedia({ reducedMotion: 'reduce' });
    await c.page.addInitScript(compterTravaux);
    if (avant) await avant(c.page);
    await c.page.goto(url);
    await c.page.getByRole('region', { name: 'Corps sélectionné' }).waitFor();
    return c;
  };
  const en3d = async (page: Any) => {
    await page.getByRole('button', { name: 'Voir en 3D' }).click();
    await page.getByText('Glisser pour tourner autour', { exact: false }).waitFor({ timeout: 60000 });
    return posee(page);
  };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-3d-')), 'k.db');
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
      // Two systems alike but for the moons: the same star, the same ringed giant at the same place.
      for (const [o, cle, lunes] of [[AVEC, 'v3-avec', true], [SANS, 'v3-sans', false]] as const) {
        const s = sys.run(gid, univers, cle, cle === 'v3-avec' ? 'Trois-D' : 'Trois-D-bis', o.q, o.r).lastInsertRowid as number;
        ast.run(s, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil-3d', 0, 0, 0.5, '{}');
        const g = ast.run(s, 'geante', 'planete', null, 0, 'gazeuse', 'Géante-3d', 3, 4, 0.6, ANNEAU).lastInsertRowid as number;
        if (lunes) {
          ast.run(s, 'geante-a', 'lune', g, 0, 'rocheux', 'Lune-a', 1, 2, 0.15, '{}');
          ast.run(s, 'geante-b', 'lune', g, 0, 'glace', 'Lune-b', 2, 8, 0.12, '{}');
          ast.run(s, 'tellus', 'planete', null, 0, 'tellurique', 'Tellus-3d', 1, 9, 0.3, '{}');
          ast.run(s, 'bizarre', 'planete', null, 0, 'anomalie', 'Anomalie-3d', 5, 6, 0.3, '{}');
          ast.run(s, 'comete', 'comete', null, 0, 'comete', 'Comète-3d', 6, 1, 0.3, '{}');
        }
      }
      // The moon before its planet: the ringed giant's rocky moon, and the same moon (same orbit, same hour) of a body that is no
      // planet's kind, which it therefore keeps to itself. Hour 8: lit from the start (at 2 it is behind the planet, on its night side).
      const s = sys.run(gid, univers, 'v3-devant', 'Trois-D-ter', DEVANT.q, DEVANT.r).lastInsertRowid as number;
      ast.run(s, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil-3d', 0, 0, 0.5, '{}');
      const g = ast.run(s, 'geante', 'planete', null, 0, 'gazeuse', 'Géante-3d', 3, 4, 0.6, ANNEAU).lastInsertRowid as number;
      const b = ast.run(s, 'bizarre', 'planete', null, 0, 'anomalie', 'Anomalie-3d', 5, 6, 0.3, '{}').lastInsertRowid as number;
      ast.run(s, 'lune-devant', 'lune', g, 0, 'rocheux', 'Lune-devant', 1, 8, 0.15, '{}');
      ast.run(s, 'lune-seule', 'lune', b, 0, 'rocheux', 'Lune-seule', 1, 8, 0.15, '{}');
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('« Voir en 3D » : une planète et une lune l’offrent ; une étoile, une comète, une anomalie non', async () => {
    const { page, ctx } = await ouvrir(adr(AVEC, 'geante'));
    try {
      for (const [cle, offre] of [['geante', true], ['geante-a', true], ['tellus', true], ['soleil', false], ['comete', false], ['bizarre', false]] as const) {
        await page.goto(adr(AVEC, cle));
        const p = page.getByRole('region', { name: 'Corps sélectionné' });
        await p.getByRole('button', { name: 'Voir l’illustration' }).waitFor();
        assert.equal(await p.getByRole('button', { name: 'Voir en 3D' }).count(), offre ? 1 : 0, cle);
      }
    } finally { await ctx.close(); }
  });

  it('1280 px : le corps peint sur son ciel ; glisser tourne autour, « Recentrer » revient, le clavier approche ; la photo et retour', async () => {
    const { page, ctx } = await ouvrir(adr(AVEC, 'geante'));
    try {
      const depart = await en3d(page);
      const toile = page.getByRole('img', { name: 'Vue 3D de Géante-3d, Gazeuse' });
      assert.equal(await toile.count(), 1, 'la toile porte son nom');
      await page.screenshot({ path: `${SHOTS}/1280-depart.png` });
      // The body in the middle, brighter than the sky's corners.
      const centre = depart[60 * 160 + 80]!;
      const coins = [depart[0]!, depart[159]!, depart[119 * 160]!, depart[119 * 160 + 159]!];
      assert.ok(centre > Math.max(...coins) + 20, `le corps au milieu (${centre.toFixed(1)}) plus clair que les coins (${coins.map((c) => c.toFixed(1))})`);
      // A drag turns round it.
      const b = await toile.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width * 0.2, b.y + b.height / 2 + 40, { steps: 10 });
      await page.mouse.up();
      const tourne = await posee(page);
      assert.ok(ecart(depart, tourne) > 2, `glisser change la vue (écart ${ecart(depart, tourne).toFixed(2)})`);
      await page.screenshot({ path: `${SHOTS}/1280-tourne.png` });
      // « Recentrer » goes back to the start.
      await page.getByRole('dialog').getByRole('button', { name: 'Recentrer' }).click();
      const revenu = await posee(page);
      assert.ok(ecart(depart, revenu) < 0.5, `« Recentrer » revient au départ (écart ${ecart(depart, revenu).toFixed(2)})`);
      // « + » from the keyboard comes closer: the body takes more of the frame.
      await toile.focus();
      for (let i = 0; i < 3; i++) await page.keyboard.press('+');
      const pres = await posee(page);
      assert.ok(claires(pres) > claires(revenu) * 1.3, `« + » approche (${claires(revenu)} → ${claires(pres)} cellules claires)`);
      await page.keyboard.press('Home');
      assert.ok(ecart(depart, await posee(page)) < 0.5, '« Début » revient au départ');
      // « Voir la photo », then back.
      await page.getByRole('dialog').getByRole('button', { name: 'Voir la photo' }).click();
      await page.locator('.cs-grande img').first().waitFor();
      assert.equal(await page.locator('.cs-3d canvas').count(), 0, 'la photo remplace la vue 3D');
      await page.getByRole('dialog').getByRole('button', { name: 'Voir en 3D' }).click();
      await page.getByText('Glisser pour tourner autour', { exact: false }).waitFor({ timeout: 60000 });
    } finally { await ctx.close(); }
  });

  it('les lunes tournent autour de leur planète : de loin, la même géante sans lunes donne une autre image', async () => {
    const loin = async (o: { q: number; r: number }) => {
      const { page, ctx } = await ouvrir(adr(o, 'geante'));
      try {
        await en3d(page);
        // Thirty « - » in one go, for a single painted image: one image per key would queue for seconds on SwiftShader.
        await page.locator('.cs-3d canvas').evaluate((c: HTMLCanvasElement) => {
          for (let i = 0; i < 30; i++) c.dispatchEvent(new KeyboardEvent('keydown', { key: '-', bubbles: true }));
        });
        await posee(page);
        await page.screenshot({ path: `${SHOTS}/loin-${o.q}.png` });
        // The moons are small by design (a disc of a few pixels from afar): read the canvas at half its size, not in 160 × 120 cells.
        return await cellules(page, 640, 280);
      } finally { await ctx.close(); }
    };
    const avec = await loin(AVEC);
    const sans = await loin(SANS);
    const encore = await loin(SANS);
    assert.equal(differentes(sans, encore), 0, 'la même géante donne la même image');
    assert.ok(differentes(avec, sans) >= 2, `les lunes se voient autour d’elle (${differentes(avec, sans)} cellules)`);
  });

  it('une lune se voit devant sa planète : le quart bas droit s’emplit, la lune reste au milieu, reculer et tourner n’y changent rien', async () => {
    const vue = async (cle: string) => {
      const { page, ctx } = await ouvrir(adr(DEVANT, cle));
      try {
        const depart = await en3d(page);
        await page.screenshot({ path: `${SHOTS}/lune-${cle}-depart.png` });
        const toile = page.getByRole('img', { name: /^Vue 3D de Lune-/ });
        await toile.focus();
        // Ten clicks then half a turn in one move: as above, no image painted per step.
        await page.getByRole('dialog').getByRole('button', { name: 'Reculer (−)' }).evaluate((bouton: HTMLButtonElement) => {
          for (let i = 0; i < 10; i++) bouton.click();
        });
        const b = await toile.boundingBox();
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        await page.mouse.down();
        await page.mouse.move(b.x + b.width / 2 + b.height, b.y + b.height / 2);
        await page.mouse.up();
        const apres = await posee(page);
        await page.screenshot({ path: `${SHOTS}/lune-${cle}-apres.png` });
        return { depart, apres };
      } finally { await ctx.close(); }
    };
    const quart = (c: number[]) => claires(c.filter((_, i) => i % 160 >= 80 && Math.floor(i / 160) >= 60));
    const devant = await vue('lune-devant');
    const seule = await vue('lune-seule');
    const centre = (c: number[]) => c[60 * 160 + 80]!;
    // At the start the quarter holds the planet: at least three times the lone moon's bright cells, and a third of the quarter.
    assert.ok(quart(devant.depart) >= 3 * quart(seule.depart), `le quart bas droit : ${quart(devant.depart)} cellules claires contre ${quart(seule.depart)} pour la lune seule`);
    assert.ok(quart(devant.depart) >= 80 * 60 / 3, `la planète couvre un tiers du quart (${quart(devant.depart)} sur ${80 * 60})`);
    // The middle is the moon, not the planet: lit at the start, and the same as the lone moon's after ten « Reculer (−) » and half a turn
    // (the moon is then on its night side, so is the lone one at the middle: the planet's disc is not there).
    assert.ok(centre(devant.depart) > 40, `la lune au milieu au départ (${centre(devant.depart).toFixed(1)})`);
    assert.ok(Math.abs(centre(devant.apres) - centre(seule.apres)) < 15, `la lune au milieu après le recul et le demi-tour (${centre(devant.apres).toFixed(1)} contre ${centre(seule.apres).toFixed(1)})`);
    assert.ok(centre(devant.apres) < 40, 'la planète n’est pas au milieu après le demi-tour');
  });

  it('390 px : la vue 3D tient dans l’écran du téléphone, ses boutons atteignables', async () => {
    const { page, ctx } = await ouvrir(adr(AVEC, 'geante'), 390, 780);
    try {
      await en3d(page);
      const b = await page.locator('.cs-3d canvas').boundingBox();
      assert.ok(b.x >= 0 && b.x + b.width <= 391, `la toile dans la largeur (${JSON.stringify(b)})`);
      for (const nom of ['Approcher (+)', 'Reculer (−)', 'Recentrer', 'Voir la photo']) {
        const bouton = page.getByRole('dialog').getByRole('button', { name: nom });
        await bouton.scrollIntoViewIfNeeded();
        assert.ok(await bouton.isVisible(), nom);
      }
      await page.screenshot({ path: `${SHOTS}/390.png` });
    } finally { await ctx.close(); }
  });

  it('un navigateur sans WebGL2 le dit, sans toile', async () => {
    const { page, ctx } = await ouvrir(adr(AVEC, 'geante'), 1280, 800, async (p) => {
      await p.addInitScript(() => {
        const avant = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...reste: unknown[]) {
          return type === 'webgl2' ? null : (avant as (...a: unknown[]) => unknown).call(this, type, ...reste);
        } as typeof avant;
      });
    });
    try {
      await page.getByRole('button', { name: 'Voir en 3D' }).click();
      await page.getByText('Ce navigateur n’affiche pas la vue 3D.').waitFor();
      assert.equal(await page.locator('.cs-3d canvas').count(), 0);
    } finally { await ctx.close(); }
  });
});
