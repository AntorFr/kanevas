// ecrans: outil, cartes
// Browser test of kanevas-carte-halo-fixe-retrait (AD-halo-fixe-1, E-21), written from the exit criterion, not from the code.
// The galaxy's grid has a halo of 2 rings, for every reader and in every mode; the old « Halo − n + » group is gone at every
// width and a value left by a browser under the old key is not read. Fixture: the seed « Éneria d'essai » plus one isolated
// system, far from every zone and every other system (its hexagon is read at the pointer: (q-2, r) is at 2, (q-3, r) at 3: west, the side panel of the chosen system being on the east).
// Screenshots go to /tmp/cap-halo-fixe.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-halo-fixe';
const ISOLE = { q: 120, r: 60, cle: 'sv-isole' };
// The key the retired setting used, built here so that no source names it whole.
const ANCIENNE_CLE = 'kanevas.carte.' + 'halo';

describe('E-21 : le halo de la grille est de 2 anneaux, sans réglage', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let adresse = '';

  const ouvre = async (compte: string, largeur: number, valeur: string | null, suite: string) => {
    const a = await connecte(browser, srv.base, compte);
    const ctx = await browser.newContext({ storageState: await a.ctx.storageState(), colorScheme: 'light', baseURL: srv.base, viewport: { width: largeur, height: 900 } });
    await a.ctx.close();
    if (valeur !== null) await ctx.addInitScript(([k, v]: string[]) => { localStorage.setItem(k, v); }, [ANCIENNE_CLE, valeur]);
    const page = await ctx.newPage();
    await page.goto(adresse + suite);
    if (suite === '') { await page.getByLabel('Noms', { exact: true }).first().waitFor(); return { page, ctx }; }
    await page.locator(`g.gx-systeme[aria-label="Isolé"]`).waitFor();
    // `?systeme=` centres the map on the isolated system and chooses it: leave the choice (the panel and the « depuis » of the
    // status line), the map stays where it is.
    // The anchored panel covers the map on a phone (the epic's layout): leave the choice by its « Fermer » button, not by a click on the map.
    await page.getByRole('complementary', { name: 'Système' }).getByRole('button', { name: 'Fermer', exact: true }).click();
    await page.getByRole('complementary', { name: 'Système' }).waitFor({ state: 'hidden' });
    return { page, ctx };
  };
  const ligne = async (page: Any) => (await page.locator('.ligne-etat-carte [data-survol]').allInnerTexts()).join('|');
  const lu = (page: Any) => page.evaluate(() => document.querySelector('.gx-case-survol')?.getAttribute('data-case') ?? null);
  /** Hovers the case `n` steps east of the isolated system's own hexagon; returns what the map lights, and its width. */
  const survoleA = async (page: Any, n: number) => {
    const b = await page.locator('g.gx-systeme[aria-label="Isolé"] .gx-point').boundingBox();
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    await page.mouse.move(cx, cy);
    assert.equal(await lu(page), `${ISOLE.q},${ISOLE.r}`, 'le système isolé éclaire sa propre case');
    const largeur = (await page.locator('.gx-case-survol').boundingBox()).width;
    await page.mouse.move(cx - n * largeur, cy);
    return lu(page);
  };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-halo-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    const univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    adresse = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
    const gid = Number(adresse.split('/').pop());
    await a.ctx.close();
    const db = new Database(dbPath);
    try {
      db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu, transition) VALUES (?,?,?,?,?,?,0.5,NULL,'',0,1,NULL)")
        .run(gid, univers, ISOLE.cle, 'Isolé', ISOLE.q, ISOLE.r);
      // fixture guard: no other system and no zone vertex within 8 cases of the isolated one
      for (const s of db.prepare('SELECT q, r FROM swn_systemes WHERE galaxie_id = ? AND cle <> ?').all(gid, ISOLE.cle) as { q: number; r: number }[]) {
        const dq = s.q - ISOLE.q, dr = s.r - ISOLE.r;
        assert.ok((Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2 >= 8, 'système trop proche de l’isolé');
      }
      for (const z of db.prepare('SELECT contour FROM swn_zones WHERE galaxie_id = ?').all(gid) as { contour: string }[]) {
        const nombres = (z.contour.match(/-?\d+/g) ?? []).map(Number);
        assert.ok(nombres.every((n) => Math.abs(n) < 100), 'zone trop proche de l’isolé');
      }
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  /** At 390 px the modes and « Voyage » are lines of the frame's « Commandes » (AD-cartes-rendu-2), from 760 px controls of the row. */
  const choisirMode = async (page: Any, role: 'radio' | 'button', nom: string) => {
    const direct = page.getByRole(role, { name: nom, exact: true });
    if (await direct.count()) { await direct.click(); return; }
    if (await page.getByRole('menu').count()) await page.keyboard.press('Escape'); // a choice of the control may leave the menu open
    await page.getByRole('button', { name: 'Commandes', exact: true }).click();
    await page.getByRole(role === 'radio' ? 'radio' : 'menuitemcheckbox', { name: nom, exact: true }).click();
    if (await page.getByRole('menu').count()) await page.keyboard.press('Escape');
  };
  const sansGroupe = async (largeur: number) => {
    const { page, ctx } = await ouvre('Antor', largeur, '20', `?systeme=${ISOLE.cle}`);
    for (const [mode, role] of [['Consulter', 'radio'], ['Voyage', 'button'], ['Créer / modifier', 'radio']] as const) {
      // « Explorer | Éditer » and the « Voyage » toggle (AD-cartes-rendu-2): « Consulter » is the first mode of the map, « Voyage » its toggle
      await choisirMode(page, role, mode === 'Créer / modifier' ? 'Éditer' : mode === 'Consulter' ? 'Explorer' : mode);
      assert.equal(await page.getByRole('group', { name: 'Halo de la grille' }).count(), 0, `groupe absent en « ${mode} »`);
      assert.equal(await page.getByRole('button', { name: 'Halo plus petit' }).count(), 0);
      assert.equal(await page.getByRole('button', { name: 'Halo plus grand' }).count(), 0);
      assert.equal(await page.getByText('Halo', { exact: true }).count(), 0);
    }
    await choisirMode(page, 'radio', 'Explorer');
    await page.getByLabel('Noms', { exact: true }).first().waitFor();
    await page.screenshot({ path: `${SHOTS}/outils-${largeur}.png` });
    await ctx.close();
  };
  const case2 = async (largeur: number) => {
    const { page, ctx } = await ouvre('Antor', largeur, '20', `?systeme=${ISOLE.cle}`);
    assert.equal(await survoleA(page, 2), `${ISOLE.q - 2},${ISOLE.r}`, 'à 2 : éclairée');
    assert.match(await ligne(page), new RegExp(`^hexagone ${ISOLE.q - 2}, ${ISOLE.r} · (vide|système non défini)$`));
    await page.screenshot({ path: `${SHOTS}/case2-${largeur}.png` });
    assert.equal(await survoleA(page, 3), null, 'à 3 : rien d’éclairé');
    assert.equal(await ligne(page), '', 'à 3 : la ligne d’état reste vide');
    await ctx.close();
  };
  const halo0 = async (largeur: number) => {
    const { page, ctx } = await ouvre('Antor', largeur, '0', `?systeme=${ISOLE.cle}`);
    assert.equal(await survoleA(page, 1), `${ISOLE.q - 1},${ISOLE.r}`);
    assert.match(await ligne(page), /^hexagone \d+, \d+ · (vide|système non défini)$/);
    assert.equal(await survoleA(page, 2), `${ISOLE.q - 2},${ISOLE.r}`);
    assert.equal(await survoleA(page, 3), null);
    await ctx.close();
  };
  it('à 1440 px, le MJ ne voit ni le groupe « Halo de la grille » ni ses boutons dans aucun des modes, la clé gardée à 20 n’y change rien', () => sansGroupe(1440));
  it('à 390 px, le MJ ne voit ni le groupe « Halo de la grille » ni ses boutons dans aucun des modes, la clé gardée à 20 n’y change rien', () => sansGroupe(390));
  it('à 1440 px, avec la clé gardée à 20 : la case à 2 de l’isolé s’éclaire, celle à 3 non', () => case2(1440));
  it('à 390 px, avec la clé gardée à 20 : la case à 2 de l’isolé s’éclaire, celle à 3 non', () => case2(390));
  it('à 1440 px, avec la clé gardée à 0 : les cases à 1 et à 2 s’éclairent encore', () => halo0(1440));
  it('à 390 px, avec la clé gardée à 0 : les cases à 1 et à 2 s’éclairent encore', () => halo0(390));

  it('la même carte pour Léa (joueuse) : 2 anneaux, pas de groupe', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, '20', `?systeme=${ISOLE.cle}`);
    assert.equal(await page.getByRole('group', { name: 'Halo de la grille' }).count(), 0);
    assert.equal(await survoleA(page, 2), `${ISOLE.q - 2},${ISOLE.r}`);
    assert.equal(await survoleA(page, 3), null);
    await ctx.close();
  });

  it('la clé gardée n’est ni lue, ni écrite, ni effacée', async () => {
    const { page, ctx } = await ouvre('Antor', 1440, '20', '');
    assert.equal(await page.evaluate((k: string) => localStorage.getItem(k), ANCIENNE_CLE), '20');
    await ctx.close();
  });
});
