// ecrans: cartes
// Browser test of kanevas-navigation-univers-cartes-rendu-systeme (E-23, B-163, B-169, B-174, AD-cartes-rendu-1 and 4): the map of a
// system in the surface frame, with its « Contenu » panel. Written from the exit criterion. Real server in stub mode, real SQLite, real
// Chromium; neutral fixture (AD-131). Screenshots go to /tmp/cap-systeme-surface.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-systeme-surface';
const O = { q: 60, r: 71 };
const NOM = 'Le très long système aux confins du secteur des Marches';

describe('E-23 la carte d’un système en surface, avec son panneau « Contenu »', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const galaxie = () => `/univers/${univers}/outils/swn/galaxie/${gid}`;
  const adr = () => `${galaxie()}/interieur/${O.q}/${O.r}`;
  const panneau = (page: Any, nom = 'Contenu') => page.getByRole('complementary', { name: nom, exact: true });
  const contenu = (page: Any) => page.locator('.commandes').getByRole('button', { name: 'Contenu', exact: true });
  const corps = (page: Any) => page.getByRole('heading', { name: /^Corps \(\d+\)$/ });
  const ligne = (page: Any, nom: string) => page.locator('#gx-liste-corps').getByRole('button', { name: new RegExp(`^${nom}`) });
  const actif = (page: Any) => page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    return e === null || e === document.body ? 'BODY' : (e.getAttribute('aria-label') ?? e.textContent ?? e.tagName).trim();
  });
  const ouvre = async (compte: string, l: number, h: number) => {
    // A fresh browser: no remembered mode, the map opens in « Explorer ».
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: l, height: h });
    await c.page.goto(adr());
    await c.page.locator('.cs-corps[data-cle="p0"]').waitFor();
    await c.page.getByText('Chargement du système…').waitFor({ state: 'detached' });
    return c;
  };
  /** The frame's « Commandes » lines, menu left open. */
  const lignes = async (page: Any): Promise<string[]> => {
    await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).click();
    await page.getByRole('menu').waitFor();
    return (await page.getByRole('menuitem').allInnerTexts()).map((t: string) => t.trim());
  };
  const coupe = async (page: Any, a: string, b: string): Promise<boolean> => {
    const x = await page.locator(a).boundingBox();
    const y = await page.locator(b).boundingBox();
    return x.x < y.x + y.width && y.x < x.x + x.width && x.y < y.y + y.height && y.y < x.y + x.height;
  };
  const avantAssistant = (page: Any) => page.evaluate(() => document.getElementById('assistant-bouton')?.previousElementSibling?.getAttribute('aria-label'));

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-css-')), 'k.db');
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
      const centre = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)")
        .run(gid, univers, 'css-centre', NOM, O.q, O.r).lastInsertRowid as number;
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(centre, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.3);
      for (let i = 0; i < 14; i++) ast.run(centre, `p${i}`, 'planete', null, 0, 'tellurique', `Monde-${i}`, i + 1, (i % 11) + 1, 0.3);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('1280 px, Antor : aucune barre documents, pastille « Cartes », « Contenu » pressé, le corps puis le contenu, « Éditer » puis « Galaxie »', async () => {
    const { page, ctx } = await ouvre('Antor', 1280, 800);
    assert.equal(await page.locator('main.principal').count(), 0, 'aucune barre documents');
    assert.match((await page.locator('.pastille-cadre').innerText()).replace(/\s+/g, ' '), /Cartes · Le très long système/);
    assert.equal(await contenu(page).getAttribute('aria-pressed'), 'true');
    assert.equal((await panneau(page).locator('.panneau-lateral-libelle').innerText()).trim().toLowerCase(), 'contenu');
    assert.equal(await panneau(page).getByRole('heading', { name: 'Corps (15)' }).count(), 1);
    assert.equal(await avantAssistant(page), 'Plein écran');
    await page.screenshot({ path: `${SHOTS}/1280-clair-mj.png` });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({ path: `${SHOTS}/1280-sombre-mj.png` });

    await ligne(page, 'Monde-0 ').click();
    await panneau(page, 'Astre').waitFor();
    assert.equal(await corps(page).count(), 0, 'un seul panneau : la sélection le prend');
    await panneau(page, 'Astre').getByRole('button', { name: 'Fermer', exact: true }).click();
    await corps(page).waitFor();

    assert.equal((await lignesSansMenu(page)).includes('Ajouter un astre…'), false);
    await page.getByRole('radio', { name: 'Éditer', exact: true }).click();
    const l = await lignes(page);
    for (const n of ['Ajouter un astre…', 'Ajouter une zone…', 'Ajouter un élément…']) assert.ok(l.includes(n), `« ${n} » dans « Commandes » : ${l}`);
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: 'Galaxie', exact: true }).click();
    await page.waitForURL((u: URL) => u.pathname === galaxie());
    await page.locator('g.gx-systeme').first().waitFor({ state: 'attached' });
    assert.match((await page.locator('.pastille-cadre').innerText()).replace(/\s+/g, ' '), /Cartes · Galaxie d/);
    await ctx.close();
  });

  /** The lines of « Commandes » when the menu exists, none otherwise; the menu is closed again. */
  const lignesSansMenu = async (page: Any): Promise<string[]> => {
    if ((await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).count()) === 0) return [];
    const l = await lignes(page);
    await page.keyboard.press('Escape');
    return l;
  };

  it('Léa : « Contenu » et « Voyage », ni modes, ni « Ajouter… », ni « MJ seul » ; « Plein écran » juste avant l’assistant', async () => {
    const { page, ctx } = await ouvre('Léa', 1280, 800);
    assert.equal(await contenu(page).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.commandes').getByRole('button', { name: 'Voyage', exact: true }).count(), 1);
    assert.equal(await page.getByRole('radiogroup', { name: 'Mode de l’outil' }).count(), 0);
    assert.deepEqual((await lignesSansMenu(page)).filter((t) => t.startsWith('Ajouter')), []);
    assert.equal(await panneau(page).getByText('MJ seul').count(), 0);
    assert.equal(await avantAssistant(page), 'Plein écran');
    await ctx.close();
  });

  for (const [l, h] of [[760, 800], [834, 1112]] as const) {
    it(`${l} px, Antor en « Explorer » : la pastille et les commandes ne se coupent pas`, async () => {
      const { page, ctx } = await ouvre('Antor', l, h);
      assert.equal(await coupe(page, '.pastille-cadre', '.commandes'), false);
      await page.screenshot({ path: `${SHOTS}/${l}-clair-mj.png` });
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.screenshot({ path: `${SHOTS}/${l}-sombre-mj.png` });
      await ctx.close();
    });
  }

  it('390 px : « Contenu » relâché, le panneau monte du bas une fois pressé', async () => {
    const { page, ctx } = await ouvre('Antor', 390, 844);
    assert.equal(await panneau(page).count(), 0);
    assert.equal(await corps(page).count(), 0);
    await page.screenshot({ path: `${SHOTS}/390-clair-ferme.png` });
    await lignes(page);
    await page.getByRole('menuitem', { name: 'Contenu', exact: true }).click();
    await corps(page).waitFor();
    const b = await panneau(page).boundingBox();
    assert.ok(b.x <= 12 && b.width >= 360 && 844 - (b.y + b.height) <= 12 && b.y > 100, `feuille en bas (${b.y}, ${b.height})`);
    await page.screenshot({ path: `${SHOTS}/390-clair-contenu.png` });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({ path: `${SHOTS}/390-sombre-contenu.png` });
    await panneau(page).getByRole('button', { name: 'Fermer', exact: true }).click();
    await corps(page).waitFor({ state: 'detached' });
    await ctx.close();
  });

  it('au clavier : Entrée sur une ligne de « Corps » garde le focus dans le panneau, Échap ferme la sélection et rend le focus à la ligne', async () => {
    const { page, ctx } = await ouvre('Antor', 1280, 800);
    await ligne(page, 'Monde-0 ').focus();
    await page.keyboard.press('Enter');
    await panneau(page, 'Astre').waitFor();
    assert.notEqual(await actif(page), 'BODY', 'le focus n’est pas perdu');
    await page.keyboard.press('Escape');
    await corps(page).waitFor();
    assert.match(await actif(page), /^Monde-0 /, 'le focus revient à la ligne');
    await ctx.close();
  });

  it('au clavier : « Fermer » sur la sélection rend le focus à la ligne qui l’a ouverte', async () => {
    const { page, ctx } = await ouvre('Léa', 1280, 800);
    await ligne(page, 'Monde-1 ').focus();
    await page.keyboard.press('Enter');
    await panneau(page, 'Astre').waitFor();
    await panneau(page, 'Astre').getByRole('button', { name: 'Fermer', exact: true }).focus();
    await page.keyboard.press('Enter');
    await corps(page).waitFor();
    assert.match(await actif(page), /^Monde-1 /);
    await ctx.close();
  });

  it('au clavier : « Fermer » sur le panneau d’un astre choisi sur la carte rend le focus à l’astre', async () => {
    const { page, ctx } = await ouvre('Léa', 1280, 800);
    await page.locator('.cs-corps[data-cle="p3"]').focus();
    await page.keyboard.press('Enter');
    await panneau(page, 'Astre').waitFor();
    await panneau(page, 'Astre').getByRole('button', { name: 'Fermer', exact: true }).focus();
    await page.keyboard.press('Enter');
    await corps(page).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-cle') ?? document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName), 'p3');
    await ctx.close();
  });

  it('une ligne choisie au bas de la liste : le panneau du corps s’ouvre par son début', async () => {
    const { page, ctx } = await ouvre('Léa', 1280, 800);
    await ligne(page, 'Monde-13 ').click();
    await panneau(page, 'Astre').waitFor();
    assert.equal(await panneau(page, 'Astre').evaluate((e: Element) => e.scrollTop), 0, 'la tête du panneau et « Fermer » sont visibles');
    await ctx.close();
  });
});
