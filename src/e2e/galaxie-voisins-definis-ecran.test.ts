// ecrans: cartes
// Browser test of kanevas-carte-rendu-apercus-galaxie-voisins (E-21, B-119, AD-apercus-1, CG-27), written from the exit criterion.
// Fixture: the trial galaxy (Port-Sel 0,0 · Vael 7,0 · Hesper 1,5, plus a secret « Station fantôme » only a GM reads). The expected order is worked out by hand below (cube distance
// of the hexagon read on the panel), not by the code. The pure calculation has its unit test (voisins-definis-revue.test.ts).
// Screenshots go to /tmp/cap-apercu-voisins (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-apercu-voisins';
const SYSTEMES: [string, number, number][] = [['Port-Sel', 0, 0], ['Vael', 7, 0], ['Hesper', 1, 5]];
const dist = (q1: number, r1: number, q2: number, r2: number) => (Math.abs(q1 - q2) + Math.abs(r1 - r2) + Math.abs(q1 - q2 + r1 - r2)) / 2;

describe('E-21 panneau d’une étoile tirée : systèmes définis les plus proches', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  let dbPath = '';
  const sql = <T>(fn: (db: Any) => T): T => { const db = new Database(dbPath); try { return fn(db); } finally { db.close(); } };
  const panneau = (page: Any) => page.getByRole('region', { name: 'Système sélectionné' });

  async function ouvrir(compte: string, largeur = 1280, theme = 'dark') {
    const ctx = await browser.newContext({ baseURL: srv.base, viewport: { width: largeur, height: largeur < 600 ? 844 : 900 }, colorScheme: theme, hasTouch: largeur < 600 });
    await ctx.request.post('/connexion-bouchon', { form: { compte }, maxRedirects: 0 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    await page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}`);
    await page.getByRole('button', { name: 'Port-Sel' }).waitFor();
    const z = page.getByRole('button', { name: 'Zoom arrière' });
    if ((await z.getAttribute('aria-disabled')) !== 'true') await z.click();
    return { ctx, page };
  }
  /** Selects the drawn star nearest to (3,0); returns its hexagon. */
  async function tirer(page: Any): Promise<[number, number]> {
    const tous: string[] = await page.locator('.gx-genere[data-genere]').evaluateAll((els: Any[]) => els.map((e) => e.getAttribute('data-genere')));
    const [q, r] = tous.map((s) => s.split(',').map(Number)).sort((a, b) => dist(a[0], a[1], 3, 0) - dist(b[0], b[1], 3, 0))[0];
    await page.locator(`.gx-genere[data-genere="${q},${r}"]`).click({ force: true });
    await panneau(page).getByRole('heading', { name: 'Système non défini' }).waitFor();
    return [q, r];
  }
  const noms = (page: Any) => panneau(page).locator('.gx-voisins button').allInnerTexts(); // carte-allure: the neighbours are the rows of a table (name, distance) in the reference's panel, no longer list items

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-voisins-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const ctx = await browser.newContext({ baseURL: srv.base });
    await ctx.request.post('/connexion-bouchon', { form: { compte: 'antor' }, maxRedirects: 0 });
    const us = (await (await ctx.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await ctx.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    await ctx.close();
  });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('une étoile tirée liste ses systèmes définis par distance puis nom, « Nom · N cases » ; un clic sur l’un le sélectionne', async () => {
    const { page, ctx } = await ouvrir('lea');
    const [q, r] = await tirer(page);
    const attendu = SYSTEMES.map(([nom, sq, sr]) => ({ nom, d: dist(q, r, sq, sr) })).sort((a, b) => a.d - b.d || a.nom.localeCompare(b.nom, 'fr'));
    await panneau(page).getByRole('heading', { name: 'Systèmes définis les plus proches' }).waitFor();
    assert.deepEqual(await noms(page), attendu.map((a) => a.nom));
    const texte = (await panneau(page).locator('.gx-voisins').innerText()).replace(/\s+/g, ' ');
    for (const a of attendu) assert.match(texte, new RegExp(`${a.nom}\\s*${a.d} cases?`));
    await page.screenshot({ path: `${SHOTS}/1-tire-1280-dark.png` });
    await panneau(page).getByRole('button', { name: attendu[0].nom, exact: true }).click();
    await panneau(page).getByRole('heading', { name: attendu[0].nom, exact: true }).waitFor();
    assert.equal(await panneau(page).getByRole('heading', { name: 'Systèmes définis les plus proches' }).count(), 0, 'un système défini n’a pas ce bloc');
    await ctx.close();
  });

  it('un système défini sélectionné n’a pas la liste (elle est celle d’une étoile tirée)', async () => {
    const { page, ctx } = await ouvrir('lea');
    await page.getByRole('button', { name: 'Vael', exact: true }).click();
    await panneau(page).getByRole('heading', { name: 'Vael' }).waitFor();
    assert.equal(await panneau(page).locator('.gx-voisins').count(), 0);
    await ctx.close();
  });

  it('exclusion : un système caché au joueur n’est pas dans sa liste ; le MJ le lit', async () => {
    sql((db) => db.prepare('UPDATE swn_systemes SET secret = 1 WHERE galaxie_id = ? AND cle = ?').run(gid, 'vael'));
    try {
      const j = await ouvrir('lea');
      await tirer(j.page);
      const vus = await noms(j.page);
      assert.ok(!vus.includes('Vael'), `Vael caché ne doit pas figurer : ${vus}`);
      assert.deepEqual([...vus].sort(), ['Hesper', 'Port-Sel']);
      assert.doesNotMatch(await j.page.content(), /Vael/);
      await j.ctx.close();
      const m = await ouvrir('antor');
      await tirer(m.page);
      assert.deepEqual([...(await noms(m.page))].sort(), ['Hesper', 'Port-Sel', 'Station fantôme', 'Vael']);
      await m.ctx.close();
    } finally {
      sql((db) => db.prepare('UPDATE swn_systemes SET secret = 0 WHERE galaxie_id = ? AND cle = ?').run(gid, 'vael'));
    }
  });

  it('largeurs et thèmes : captures du panneau d’une étoile tirée à 390 et 1280 px, clair et sombre, sans défilement horizontal', async () => {
    for (const largeur of [390, 1280]) for (const theme of ['dark', 'light']) {
      const { page, ctx } = await ouvrir('lea', largeur, theme);
      await tirer(page);
      await panneau(page).getByRole('heading', { name: 'Systèmes définis les plus proches' }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `pas de défilement horizontal à ${largeur}`);
      await page.screenshot({ path: `${SHOTS}/2-tire-${largeur}-${theme}.png` });
      await ctx.close();
    }
  });
});
