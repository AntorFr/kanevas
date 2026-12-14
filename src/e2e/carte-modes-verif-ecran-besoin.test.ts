// ecrans: outil, cartes
// Vérification indépendante de kanevas-carte-rendu-modes (B-121, E-21), écrite depuis le critère de sortie : le MJ voit trois modes,
// la joueuse deux, son ?mode=edition ouvre « Consulter », le MJ en mode joueur perd « Créer / modifier » sans rechargement.
// Écran : E-21 (carte de la galaxie). Captures dans /tmp/cap-modes-verif.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-modes-verif';

describe('E-21 : les modes de la carte par rôle', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let adresse = '';

  const ouvre = async (compte: string, suite = '') => {
    const a = await connecte(browser, srv.base, compte);
    const ctx = await browser.newContext({ storageState: await a.ctx.storageState(), baseURL: srv.base, viewport: { width: 1280, height: 900 } });
    await a.ctx.close();
    const page = await ctx.newPage();
    await page.goto(adresse + suite);
    await page.locator('g.gx-systeme[aria-label="Vael"]').waitFor();
    return { page, ctx };
  };
  const radios = (page: Any) => page.getByRole('toolbar', { name: 'Modes' }).getByRole('radio');

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    const univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    adresse = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
    await a.ctx.close();
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('le MJ voit trois modes, la joueuse deux', async () => {
    const lea = await ouvre('Léa');
    assert.deepEqual(await radios(lea.page).allInnerTexts(), ['Consulter', 'Voyage']);
    await lea.page.screenshot({ path: `${SHOTS}/lea.png` });
    await lea.ctx.close();
    const antor = await ouvre('Antor');
    assert.deepEqual(await radios(antor.page).allInnerTexts(), ['Consulter', 'Voyage', 'Créer / modifier']);
    await antor.page.screenshot({ path: `${SHOTS}/antor.png` });
    await antor.ctx.close();
  });

  it('la joueuse qui ouvre ?mode=edition obtient « Consulter », sans bouton d\'écriture', async () => {
    const { page, ctx } = await ouvre('Léa', '?mode=edition');
    assert.equal(await page.getByRole('radio', { name: 'Consulter', exact: true }).getAttribute('aria-checked'), 'true');
    assert.equal(await page.getByRole('button', { name: 'Placer un système' }).count(), 0);
    await ctx.close();
  });

  it('un lien ?mode=voyage ouvre « Voyage » pour la joueuse', async () => {
    const { page, ctx } = await ouvre('Léa', '?mode=voyage');
    assert.equal(await page.getByRole('radio', { name: 'Voyage', exact: true }).getAttribute('aria-checked'), 'true');
    await page.screenshot({ path: `${SHOTS}/voyage.png` });
    await ctx.close();
  });

  it('le MJ voit les outils d\'écriture seulement en « Créer / modifier »', async () => {
    const { page, ctx } = await ouvre('Antor');
    assert.equal(await page.getByRole('button', { name: 'Placer un système' }).count(), 0);
    await page.getByRole('radio', { name: 'Créer / modifier', exact: true }).click();
    await page.getByRole('button', { name: 'Placer un système' }).waitFor();
    await page.screenshot({ path: `${SHOTS}/edition.png` });
    await ctx.close();
  });

  it('le MJ qui passe en mode joueur perd « Créer / modifier » sans recharger la page', async () => {
    const { page, ctx } = await ouvre('Antor');
    await page.evaluate(() => { (window as Any).__verif = 'meme-page'; });
    await page.getByRole('radio', { name: /Joueur/ }).click();
    await page.waitForFunction(() => document.querySelectorAll('[role="toolbar"][aria-label="Modes"] [role="radio"]').length === 2);
    assert.equal(await page.getByRole('radio', { name: /Créer/ }).count(), 0);
    assert.equal(await page.evaluate(() => (window as Any).__verif), 'meme-page');
    await ctx.close();
  });
});
