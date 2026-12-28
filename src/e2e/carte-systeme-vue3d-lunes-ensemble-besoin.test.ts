// ecrans: cartes
// Browser test of E-23 « System », written from the need of `kanevas-vue3d-lunes` alone (the exit criterion): on a gas giant with
// five moons (a fixture inserted here in the trial galaxy, no data of the reference universe) every moon's panel opens its 3D
// view zoomed on the moon, as large as a lone moon, with its planet shrinking as the rank grows and its sister moons drawn; the
// planet's view draws its five moons and « Reculer (−) » puts them all in the frame.
// Where a picture is compared with a control, the control is the same fixture with one thing moved in the database (a sister's
// hour, the moons' planet), put back afterwards. Screenshots go to /tmp/cap-vue3d-lunes-ensemble (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecteEdition, playwright, skipBrowser, startServer, withStartupLock, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-vue3d-lunes-ensemble';
const SYS = { q: 70, r: 61 };

/** A canvas shrunk to w × h cells of luminance (0–255). */
const lire = (c: Any, w: number, h: number) => {
  const o = document.createElement('canvas');
  o.width = w;
  o.height = h;
  const x = o.getContext('2d')!;
  x.drawImage(c, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  const out: number[] = [];
  for (let i = 0; i < d.length; i += 4) out.push(Math.round(0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!));
  return out;
};

describe('E-23 chaque lune dans la scène de sa planète (kanevas-vue3d-lunes, critère de sortie)', { skip: skipBrowser, timeout: 1800000 }, () => {
  let srv: Server;
  let browser: Any;
  let dbPath = '';
  let univers = 0;
  let gid = 0;
  const adr = (cle: string) => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${SYS.q}/${SYS.r}/astre/${cle}`;
  const sql = (req: string, ...args: Any[]) => { const db = new Database(dbPath); try { db.prepare(req).run(...args); } finally { db.close(); } };
  const panneau = (page: Any) => page.getByRole('region', { name: 'Corps sélectionné' });
  const ouvrir = async (cle: string) => {
    const c = await connecteEdition(browser, srv.base, 'Léa');
    await c.page.setViewportSize({ width: 1280, height: 800 });
    await c.page.emulateMedia({ reducedMotion: 'reduce' });
    await c.page.goto(adr(cle));
    await panneau(c.page).waitFor();
    return c;
  };
  /** Waits until the canvas named `nom` (in `racine`) gives the same picture at `n` polls running, and returns it at w × h cells. */
  const posee = async (page: Any, nom: string, w: number, h: number, n = 3, pas = 500) => {
    await page.evaluate(() => { (window as Any).__ens = { s: -1, n: 0 }; });
    await page.waitForFunction(([nm, ww, hh, need]: Any[]) => {
      const c = [...document.querySelectorAll('canvas')].find((e) => (e.getAttribute('aria-label') ?? '').startsWith(nm)) as HTMLCanvasElement | undefined;
      if (!c || getComputedStyle(c).opacity !== '1') return false;
      const o = document.createElement('canvas');
      o.width = 160; o.height = 120;
      const x = o.getContext('2d')!;
      x.drawImage(c, 0, 0, 160, 120);
      const d = x.getImageData(0, 0, 160, 120).data;
      let s = 0;
      for (let i = 0; i < d.length; i += 4) s = (s * 31 + d[i]! + d[i + 1]! * 7 + d[i + 2]! * 13) >>> 0;
      const wd = window as Any;
      wd.__ens = { s, n: wd.__ens.s === s ? wd.__ens.n + 1 : 0 };
      return wd.__ens.n >= need;
    }, [nom, w, h, n], { polling: pas, timeout: 90000 });
    const el = await page.locator('canvas').evaluateAll((cs: Any[], nm: string) => cs.findIndex((e) => (e.getAttribute('aria-label') ?? '').startsWith(nm)), nom);
    const poignee = await page.locator('canvas').nth(el).elementHandle();
    return page.evaluate(([c, ww, hh, f]: Any[]) => (new Function('c', 'w', 'h', `return (${f})(c, w, h)`))(c, ww, hh), [poignee, w, h, lire.toString()]);
  };
  /** The panel's picture of a moon, once drawn. */
  const lune = async (k: number | 'seule') => {
    const nom = k === 'seule' ? 'Lune-seule' : `Lune-${k}`;
    const c = await ouvrir(k === 'seule' ? 'lune-seule' : `lune-${k}`);
    try {
      const cells: number[] = await posee(c.page, `Vue 3D de ${nom}`, 160, 120);
      await c.page.screenshot({ path: `${SHOTS}/lune-${k}-${Date.now()}.png` });
      return cells;
    } finally { await c.ctx.close(); }
  };
  const quartBasDroit = (a: number[]) => { let n = 0; for (let y = 60; y < 120; y++) for (let x = 80; x < 160; x++) if (a[y * 160 + x]! > 40) n++; return n; };
  /** The top edge of the moon at the middle of the 160 × 120 picture: the first row from the top, below the sky, where three columns round the middle are lit together. */
  const bordHaut = (a: number[]) => { for (let y = 8; y < 60; y++) if ([78, 80, 82].every((x) => a[y * 160 + x]! > 30)) return y; return 60; };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-v3d-lunes-ens-')), 'k.db');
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
        .run(gid, univers, 'ens-sys', 'Lunes-ensemble', SYS.q, SYS.r).lastInsertRowid as number;
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille, aspect) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
      ast.run(s, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil-e', 0, 0, 0.5, '{}');
      const g = ast.run(s, 'geante', 'planete', null, 0, 'gazeuse', 'Géante-e', 3, 4, 0.6, '{}').lastInsertRowid as number;
      const b = ast.run(s, 'bizarre', 'planete', null, 0, 'anomalie', 'Anomalie-e', 5, 6, 0.3, '{}').lastInsertRowid as number;
      // Five rocky moons of orbits 1 to 5, all at hour 8 (lit); a lone moon of an anomaly, which has no 3D view.
      for (let k = 1; k <= 5; k++) ast.run(s, `lune-${k}`, 'lune', g, 0, 'rocheux', `Lune-${k}`, k, 8, 0.15, '{}');
      ast.run(s, 'lune-seule', 'lune', b, 0, 'rocheux', 'Lune-seule', 1, 8, 0.15, '{}');
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('E-23 chaque lune, de la 1re à la 5e, s’ouvre zoomée comme une lune seule : son disque monte au tiers de la hauteur au-dessus du centre', async () => {
    const bords: Record<string, number> = {};
    for (const k of [1, 2, 3, 4, 5, 'seule'] as const) bords[String(k)] = bordHaut(await lune(k));
    // 120 cells high, the moon's radius a third of it: the edge is 40 cells above the middle, row 20 (±2).
    for (const [k, y] of Object.entries(bords)) assert.ok(y >= 17 && y <= 22, `lune ${k} : bord haut du disque à la ligne ${y} sur 120, attendu 17 à 22 (zoomée au tiers de la hauteur)`);
    assert.ok(Math.abs(bords['5']! - bords['seule']!) <= 2, `la 5e lune (${bords['5']}) aussi grande que la lune seule (${bords['seule']})`);
  });

  it('E-23 la planète vue de la pose de départ décroît à chaque rang : 1re > 2e > 3e > 4e > 5e, la 1re au moins cinq fois la 5e', async () => {
    const claires: number[] = [];
    for (const k of [1, 2, 3, 4, 5] as const) claires.push(quartBasDroit(await lune(k)));
    for (let i = 1; i < 5; i++) assert.ok(claires[i - 1]! - claires[i]! >= 80, `rang ${i} : ${claires[i - 1]} cellules claires du quart bas droit, rang ${i + 1} : ${claires[i]} — la planète doit décroître avec le rang (${claires.join(', ')})`);
    assert.ok(claires[0]! >= 5 * claires[4]!, `la 1re (${claires[0]}) au moins cinq fois la 5e (${claires[4]})`);
  });

  it('E-23 les autres lunes de la planète sont dessinées dans la vue d’une lune : changer l’heure des sœurs change l’image des lunes 2 à 5', async () => {
    for (const k of [2, 3, 4, 5]) {
      const avec = await lune(k);
      sql("UPDATE swn_astres SET heure = 2 WHERE cle LIKE 'lune-_' AND cle != ?", `lune-${k}`);
      let apres: number[];
      try { apres = await lune(k); } finally { sql("UPDATE swn_astres SET heure = 8 WHERE cle LIKE 'lune-_'"); }
      const diff = avec.filter((v, i) => Math.abs(v - apres[i]!) > 25).length;
      assert.ok(diff >= 8, `lune ${k} : ${diff} cellules changent quand ses sœurs changent d’heure, attendu au moins 8 : les sœurs ne sont pas dans la scène`);
    }
  });

  it('E-23 la vue de la planète dessine ses cinq lunes, et « Reculer (−) » les met toutes dans le cadre', async () => {
    // Full size of the canvas, read in the page: 1155 × 560 in the 1280 × 800 window.
    const pleine = async (nom: string) => {
      const c = await ouvrir('geante');
      try {
        await panneau(c.page).getByRole('button', { name: 'Voir en 3D' }).click();
        const d = c.page.getByRole('dialog');
        await d.waitFor();
        await posee(c.page, 'Vue 3D de Géante-e', 4, 4, 3, 1000);
        for (let i = 0; i < 60; i++) await d.getByRole('button', { name: 'Reculer (−)' }).click();
        await posee(c.page, 'Vue 3D de Géante-e', 4, 4, 4, 1000);
        const r = await c.page.evaluate(() => {
          const cv = [...document.querySelectorAll('canvas')].find((e) => (e.getAttribute('aria-label') ?? '').startsWith('Vue 3D de Géante-e')) as HTMLCanvasElement;
          const o = document.createElement('canvas');
          o.width = cv.width; o.height = cv.height;
          const x = o.getContext('2d')!;
          x.drawImage(cv, 0, 0);
          const dd = x.getImageData(0, 0, cv.width, cv.height).data;
          const out: number[] = [];
          for (let i = 0; i < dd.length; i += 4) out.push(Math.round(0.2126 * dd[i]! + 0.7152 * dd[i + 1]! + 0.0722 * dd[i + 2]!));
          return { w: cv.width, h: cv.height, out };
        });
        await c.page.screenshot({ path: `${SHOTS}/planete-${nom}.png` });
        return r;
      } finally { await c.ctx.close(); }
    };
    const avec = await pleine('avec');
    // Control: the five moons round another planet (the anomaly) — the same planet and the same sky, its view drawn without moons.
    sql("UPDATE swn_astres SET parent_id = (SELECT id FROM swn_astres WHERE cle = 'bizarre') WHERE cle LIKE 'lune-_'");
    let sans: Awaited<ReturnType<typeof pleine>>;
    try { sans = await pleine('sans'); } finally { sql("UPDATE swn_astres SET parent_id = (SELECT id FROM swn_astres WHERE cle = 'geante') WHERE cle LIKE 'lune-_'"); }
    assert.equal(avec.w, sans.w);
    const { w, h } = avec;
    // The cells that differ outside the planet's own disc (20 px round the middle) are the moons: gather them into dots.
    const m = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) if (Math.abs(avec.out[i]! - sans.out[i]!) > 30 && Math.hypot((i % w) - w / 2, Math.floor(i / w) - h / 2) > 20) m[i] = 1;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < w * h; i++) {
      if (m[i] !== 1) continue;
      const pile = [i]; m[i] = 2; let n = 0, sx = 0, sy = 0;
      while (pile.length) {
        const j = pile.pop()!; n++; sx += j % w; sy += Math.floor(j / w);
        for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
          const x = (j % w) + dx, y = Math.floor(j / w) + dy;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          if (m[y * w + x] === 1) { m[y * w + x] = 2; pile.push(y * w + x); }
        }
      }
      pts.push([sx / n, sy / n]);
    }
    assert.equal(pts.length, 5, `les cinq lunes sont dans le cadre à « Reculer » le plus loin : ${pts.length} points trouvés (${pts.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ')})`);
    for (const [x, y] of pts) assert.ok(x > 3 && y > 3 && x < w - 3 && y < h - 3, `une lune (${Math.round(x)},${Math.round(y)}) touche le bord du cadre`);
  });
});
