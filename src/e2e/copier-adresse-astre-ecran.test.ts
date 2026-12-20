// ecrans: cartes, systeme
// Browser test of kanevas-carte-rendu-liens-profonds-copier (B-119, P-29, E-23), written from the exit criterion.
// Screenshots go to /tmp/cap-copier-adresse (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-copier-adresse';
const O = { q: 70, r: 71 };

describe('E-23 « Copier l’adresse » du panneau d’un astre', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const chemin = (suffixe = '') => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${O.q}/${O.r}${suffixe}`;
  const panneau = (page: Any) => page.getByRole('region', { name: 'Corps sélectionné' });

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-copier-adresse-')), 'k.db');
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
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)");
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      const centre = sys.run(gid, univers, 'cp-centre', 'Clyra', O.q, O.r).lastInsertRowid as number;
      ast.run(centre, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil-cp', 0, 0, 0.3);
      ast.run(centre, 'clyra-ii', 'planete', null, 0, 'tellurique', 'Clyra-II', 2, 3, 0.3);
      ast.run(centre, 'mon astre', 'planete', null, 0, 'gazeuse', 'Astre-espace', 3, 4, 0.3);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  const ouvrir = async (compte: string, url: string, droits = true) => {
    const c = await connecte(browser, srv.base, compte);
    if (droits) await c.ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: srv.base });
    await c.page.setViewportSize({ width: 1280, height: 800 });
    await c.page.goto(url);
    await panneau(c.page).waitFor();
    return c;
  };

  for (const compte of ['Léa', 'Antor']) {
    it(`${compte} : « Copier l’adresse » copie l’adresse de Clyra-II sans ?mode=, toast, et l’adresse rouvre l’astre`, async () => {
      const { page, ctx } = await ouvrir(compte, chemin('/astre/clyra-ii?mode=joueur'));
      const bouton = panneau(page).getByRole('button', { name: 'Copier l’adresse' });
      assert.equal(await bouton.count(), 1);
      await bouton.click();
      await page.getByText('Adresse copiée.').first().waitFor();
      const lien = (await page.evaluate(() => navigator.clipboard.readText())) as string;
      assert.equal(lien, `${srv.base}/univers/${univers}/outils/swn/galaxie/${gid}/interieur/70/71/astre/clyra-ii`);
      assert.ok(!lien.includes('mode='));
      // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
      await page.screenshot({ path: `${SHOTS}/${compte}-copie.png`, fullPage: false });
      const neuve = await ctx.newPage();
      await neuve.goto(lien);
      const p = panneau(neuve);
      await p.getByRole('heading', { name: 'Clyra-II' }).waitFor();
      assert.equal(await neuve.locator('.cs-corps[data-cle="clyra-ii"]').getAttribute('aria-pressed'), 'true');
      await ctx.close();
    });
  }

  it('une clé à espace est encodée dans l’adresse copiée', async () => {
    const { page, ctx } = await ouvrir('Léa', chemin('/astre/mon%20astre'));
    await panneau(page).getByRole('button', { name: 'Copier l’adresse' }).click();
    await page.getByText('Adresse copiée.').first().waitFor();
    const lien = (await page.evaluate(() => navigator.clipboard.readText())) as string;
    assert.ok(lien.endsWith('/interieur/70/71/astre/mon%20astre'), lien);
    await ctx.close();
  });

  it('presse-papiers refusé : l’adresse s’affiche dans un champ, sans toast', async () => {
    const { page, ctx } = await ouvrir('Léa', chemin('/astre/clyra-ii'), false);
    const refus = "Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('refusé')) }, configurable: true });";
    await page.evaluate(refus);
    assert.equal(await panneau(page).getByLabel('Adresse de l’astre', { exact: true }).count(), 0);
    await panneau(page).getByRole('button', { name: 'Copier l’adresse' }).click();
    const champ = panneau(page).getByLabel('Adresse de l’astre', { exact: true });
    await champ.waitFor();
    assert.equal(await champ.innerText(), `${srv.base}/univers/${univers}/outils/swn/galaxie/${gid}/interieur/70/71/astre/clyra-ii`);
    assert.equal(await page.getByText('Adresse copiée.').count(), 0);
    await page.screenshot({ path: `${SHOTS}/refuse.png`, fullPage: false });
    await ctx.close();
  });
});
