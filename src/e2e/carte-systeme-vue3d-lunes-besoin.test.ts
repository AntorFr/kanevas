// ecrans: cartes
// Browser test of E-23 « System », every moon zoomed in its planet's scene (kanevas-vue3d-lunes, AD-vue3d-lunes-2): the panel
// of the fifth moon of a planet shows its 3D view, the scene round it (the planet and the other moons at their places), where
// a moon left alone shows a body alone. The fixture is inserted here in the trial galaxy, no data of the reference universe.
// Screenshots go to /tmp/cap-vue3d-lunes-besoin (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecteEdition, playwright, skipBrowser, startServer, withStartupLock, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-vue3d-lunes-besoin';
const SYS = { q: 70, r: 61 };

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

describe('E-23 la 5e lune s’ouvre dans la scène de sa planète (kanevas-vue3d-lunes)', { skip: skipBrowser, timeout: 900000 }, () => {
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
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-v3d-lunes-')), 'k.db');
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
        .run(gid, univers, 'vl-sys', 'Lunes-3D', SYS.q, SYS.r).lastInsertRowid as number;
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille, aspect) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
      ast.run(s, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil-l', 0, 0, 0.5, '{}');
      const g = ast.run(s, 'geante', 'planete', null, 0, 'gazeuse', 'Géante-l', 3, 4, 0.6, '{}').lastInsertRowid as number;
      const b = ast.run(s, 'bizarre', 'planete', null, 0, 'anomalie', 'Anomalie-l', 5, 6, 0.3, '{}').lastInsertRowid as number;
      // Five rocky moons of orbits 1 to 5, all at hour 8 (lit from the start); the same fifth moon of an anomaly, alone.
      for (let k = 1; k <= 5; k++) ast.run(s, `lune-${k}`, 'lune', g, 0, 'rocheux', `Lune-${k}`, k, 8, 0.15, '{}');
      ast.run(s, 'lune-seule', 'lune', b, 0, 'rocheux', 'Lune-seule', 1, 8, 0.15, '{}');
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('E-23 la 5e lune : sa vue 3D couvre le cadre et montre sa scène, plus que la lune restée seule', async () => {
    const cinq = await ouvrir('lune-5', );
    let claires5 = 0;
    try {
      const toile = await vue3d(cinq.page, 'Vue 3D de Lune-5');
      const cadre = await panneau(cinq.page).getByRole('img', { name: 'Illustration de Lune-5' }).boundingBox();
      const t = await toile.boundingBox();
      assert.ok(Math.abs(t.width - cadre.width) < 3 && Math.abs(t.height - cadre.height) < 3, 'la 3D prend le cadre de la photo');
      claires5 = quartBasDroit(await cellules(cinq.page, 'Vue 3D de Lune-5'));
      await cinq.page.screenshot({ path: `${SHOTS}/lune-5.png` });
    } finally { await cinq.ctx.close(); }
    const seule = await ouvrir('lune-seule');
    try {
      await vue3d(seule.page, 'Vue 3D de Lune-seule');
      const claires1 = quartBasDroit(await cellules(seule.page, 'Vue 3D de Lune-seule'));
      await seule.page.screenshot({ path: `${SHOTS}/lune-seule.png` });
      assert.ok(Math.abs(claires5 - claires1) >= 100, `le quart bas droit de la 5e lune (${claires5}) diffère de celui de la lune seule (${claires1}) : la 5e lune n'est plus dans la vue d'un corps seul`);
    } finally { await seule.ctx.close(); }
  });

  it('E-23 la planète décroît avec le rang de la lune : le quart bas droit de la 1re compte 500 cellules claires de plus que celui de la 5e', async () => {
    const mesure = async (cle: string, nom: string) => {
      const c = await ouvrir(cle);
      try {
        await vue3d(c.page, `Vue 3D de ${nom}`);
        const n = quartBasDroit(await cellules(c.page, `Vue 3D de ${nom}`));
        await c.page.screenshot({ path: `${SHOTS}/rang-${cle}.png` });
        return n;
      } finally { await c.ctx.close(); }
    };
    const premiere = await mesure('lune-1', 'Lune-1');
    const cinquieme = await mesure('lune-5', 'Lune-5');
    assert.ok(premiere - cinquieme >= 500, `quart bas droit : 1re lune ${premiere}, 5e ${cinquieme} : la planète doit y décroître avec le rang`);
  });
});
