// ecrans: cartes
// Browser test of kanevas-carte-rendu-zones-illustrations-clic (B-119, E-23, P-28), written from the exit criterion, not from the code:
// a click on the belt, a cloud or a lensed cloud of the sky opens the panel of the formation with the frame of its family; a click in the void opens nothing.
// The geometry of the hit is proved by the pure tests (`formation-au-point-revue.test.ts`) and the data by the door; the screen keeps what is seen.
// Screenshots in /tmp/cap-clic-formation (never in the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { attendre, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';
import { attendreSysteme, relacherContenu } from './fixtures/aides-systeme.ts';

const SHOTS = '/tmp/cap-clic-formation';
const P = { q: 76, r: 70 };
const U = 44;
const rayon = (o: number) => (o < 1 ? 1.5 * U * o : U * (o + 0.5));
const plan = (r: number, h: number): [number, number] => { const t = (h / 12) * 2 * Math.PI; return [r * Math.sin(t), -r * Math.cos(t)]; };

describe('B-119 / E-23 : un clic sur le ciel d’un système ouvre la formation sous le pointeur', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const ouvrir = async (largeur: number, hauteur: number) => {
    const c = await connecte(browser, srv.base, 'Antor');
    await c.page.setViewportSize({ width: largeur, height: hauteur });
    await c.page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${P.q}/${P.r}`);
    await attendreSysteme(c.page);
    if ((c.page.viewportSize()?.width ?? 0) >= 760) await relacherContenu(c.page); // the clicks aim at the map, not at the contents panel
    await c.page.waitForFunction(() => (window as Any).__carteSysteme?.()?.pret === true, undefined, { timeout: 30000 });
    await c.page.waitForFunction(() => !!document.querySelector('canvas[data-ceinture]')?.getAttribute('data-ciel-fond'), undefined, { timeout: 30000 });
    return c;
  };
  /** Clicks the sky at a world point (pixels of the fitted view at zoom 1, the star at the origin). */
  // The fit frames the transition, as the reference's (carte-allure): at 390 px a far formation can lie outside it, and the
  // fit is already the lowest zoom there, so the view is dragged until the point is on the canvas, as a user would.
  const cliquer = async (page: Any, [wx, wy]: [number, number]) => {
    const boite = await page.locator('canvas[data-ceinture]').boundingBox();
    const ecran = async () => {
      const croquis = await page.evaluate(() => (window as Any).__carteSysteme());
      const etoile = croquis.corps.find((c: Any) => c.genre === 'etoile');
      const alpha = croquis.corps.find((c: Any) => c.cle === 'alpha');
      const echelle = Math.hypot(alpha.x - etoile.x, alpha.y - etoile.y) / rayon(1);
      return [etoile.x + wx * echelle, etoile.y + wy * echelle];
    };
    let [x, y] = await ecran();
    const marge = 40;
    const dx = x < marge ? marge - x : x > boite.width - marge ? boite.width - marge - x : 0;
    const dy = y < marge ? marge - y : y > boite.height - marge ? boite.height - marge - y : 0;
    if (dx || dy) {
      // a start on the sky, never on a floating control (the commands cover the map's top at 390 px)
      const libres = await page.evaluate((pts: number[][]) => pts.filter(([px, py]) => {
        const e = document.elementFromPoint(px, py);
        return !!e && !e.closest('button, a, label, input, [role="toolbar"], [role="radiogroup"]');
      }), [[0.5, 0.62], [0.85, 0.75], [0.15, 0.8], [0.5, 0.45]].map(([fx, fy]) => [boite.x + boite.width * fx, boite.y + boite.height * fy]));
      assert.ok(libres.length > 0, 'un point de ciel libre pour glisser');
      const [sx, sy] = libres[0];
      await page.mouse.move(sx, sy);
      await page.mouse.down();
      await page.mouse.move(sx + dx, sy + dy, { steps: 8 });
      await page.mouse.up();
      [x, y] = await ecran();
    }
    await page.mouse.click(boite.x + x, boite.y + y);
  };
  const cadre = (page: Any, nom: string) => page.getByRole('img', { name: nom });

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-clic-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    await a.ctx.close();
    const db = new Database(dbPath);
    try {
      const id = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)")
        .run(gid, univers, 'clic', 'Clic-sys', P.q, P.r).lastInsertRowid as number;
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(id, 'etoile', 'etoile', null, 0, 'jaune', 'Soleil-clic', 0, 0, 1);
      ast.run(id, 'alpha', 'planete', null, 0, 'tellurique', 'Alpha-clic', 1, 3, 0.3);
      const form = db.prepare('INSERT INTO swn_formations (systeme_id, cle, forme, etoile_rang, nom, parametres) VALUES (?,?,?,?,?,?)');
      form.run(id, 'ceinture', 'anneau', 0, 'Ceinture-clic', JSON.stringify({ de: 2.6, a: 3.4, rochers: 0.8 }));
      form.run(id, 'nebuleuse', 'nuage', 0, 'Nebuleuse-clic', JSON.stringify({ orbite: 5, heure: 4, brume: '#c98a5a', voile: { couleur: '#5a6cff', force: 0.4 } }));
      form.run(id, 'anomalie', 'nuage', 0, 'Anomalie-clic', JSON.stringify({ orbite: 6, heure: 9, lentille: { force: 0.7, couleur: '#ffd27a' } }));
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  for (const [largeur, hauteur] of [[1280, 800], [390, 800]]) {
    for (const [cle, point, libelle, nom] of [
      ['ceinture', plan(rayon(3.0), 6), 'Illustration de Ceinture-clic, ceinture', 'Ceinture-clic'],
      ['nebuleuse', plan(rayon(5), 4), 'Illustration de Nebuleuse-clic, nébuleuse', 'Nebuleuse-clic'],
      ['anomalie', plan(rayon(6), 9), 'Illustration de Anomalie-clic, anomalie', 'Anomalie-clic'],
    ] as [string, [number, number], string, string][]) {
      it(`${largeur} px : un clic sur ${cle} ouvre le panneau de ${nom} avec le cadre de sa famille`, async () => {
        const { page, ctx } = await ouvrir(largeur!, hauteur!);
        await cliquer(page, point);
        await cadre(page, libelle).waitFor({ timeout: 10000 });
        const panneau = page.getByRole('region', { name: 'Zone sélectionnée' });
        assert.equal(await panneau.count(), 1);
        assert.equal(await panneau.getByRole('heading', { name: nom }).count(), 1);
        assert.equal(await page.getByRole('img', { name: /^Illustration de / }).count(), 1, 'un seul cadre');
        // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
        await page.screenshot({ path: `${SHOTS}/${cle}-${largeur}.png`, fullPage: false });
        await ctx.close();
      });
    }
  }

  it('un clic dans le vide n’ouvre rien et ferme le panneau ouvert', async () => {
    const { page, ctx } = await ouvrir(1280, 800);
    await cliquer(page, plan(rayon(1.8), 6));
    await attendre(page);
    assert.equal(await page.getByRole('img', { name: /^Illustration de / }).count(), 0, 'rien ouvert dans le vide');
    assert.equal(await page.getByRole('region', { name: 'Zone sélectionnée' }).count(), 0);
    await cliquer(page, plan(rayon(3.0), 6));
    await cadre(page, 'Illustration de Ceinture-clic, ceinture').waitFor();
    await cliquer(page, plan(rayon(1.8), 6));
    await page.getByRole('region', { name: 'Zone sélectionnée' }).waitFor({ state: 'detached', timeout: 10000 });
    assert.equal(await page.getByRole('img', { name: /^Illustration de / }).count(), 0);
    await ctx.close();
  });

  it('un corps choisi après une formation : le panneau du corps seul, jamais deux', async () => {
    const { page, ctx } = await ouvrir(1280, 800);
    await cliquer(page, plan(rayon(3.0), 6));
    await cadre(page, 'Illustration de Ceinture-clic, ceinture').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('button.cs-corps[data-cle="alpha"]').focus();
    await page.keyboard.press('Enter');
    await cadre(page, /^Illustration de Alpha-clic/).waitFor({ timeout: 10000 });
    assert.equal(await page.getByRole('region', { name: 'Zone sélectionnée' }).count(), 0);
    assert.equal(await page.getByRole('img', { name: /^Illustration de / }).count(), 1);
    await ctx.close();
  });
});
