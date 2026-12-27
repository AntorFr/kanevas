// ecrans: outil
// Browser tests of kanevas-personnages-jouer (E-45 en jeu): the states of docs/systemes/outils/personnages-jeu.md « States » that the other
// jouer files leave out — the page's « Connexion perdue. », a failing « Recharger », a failed-write message that a later saved gesture
// does not erase. Written from the need, not from the code. Seed « Éneria d'essai »: Marta Venn (Léa), 7 hit points at most.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

describe('E-45 jouer besoin : états d’écriture et de connexion', { skip: skipBrowser, timeout: 300000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;
  const RIEN_ENREGISTRE = /^Connexion perdue — rien n['’]a été enregistré\./;

  /** Léa on Marta, from an empty state of play. */
  async function ouvrir() {
    const c = await connecte(browser, srv.base, 'Léa');
    await c.page.setViewportSize({ width: 834, height: 1100 });
    const v = (await (await c.page.request.get(`${API()}/${marta}`)).json()) as Any;
    assert.equal((await c.page.request.put(`${API()}/${marta}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: {} } })).status(), 200);
    await c.page.goto(`/univers/${univers}/outils/swn/personnages/${marta}`);
    await c.page.getByRole('textbox', { name: 'Points de vie' }).waitFor();
    return c;
  }
  const pv = (page: Any) => page.getByRole('textbox', { name: 'Points de vie' }).inputValue();
  const retirer = (page: Any) => page.getByRole('button', { name: 'Retirer un point de vie' }).click();

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    marta = ((await (await a.page.request.get(API())).json()) as Any).personnages.find((p: Any) => p.nom === 'Marta Venn').id;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('réseau coupé : « Connexion perdue. » paraît sur la page', async () => {
    const { page, ctx } = await ouvrir();
    assert.equal(await page.getByText('Connexion perdue.', { exact: true }).count(), 0);
    await ctx.setOffline(true);
    await retirer(page);
    await page.getByText('Connexion perdue.', { exact: true }).waitFor({ timeout: 15000 });
    await ctx.setOffline(false);
    await ctx.close();
  });

  it('« Recharger » qui échoue : « Réessayer » paraît, et le toucher recharge la valeur écrite entre-temps', async () => {
    const { page, ctx } = await ouvrir();
    const v = (await (await page.request.get(`${API()}/${marta}`)).json()) as Any;
    assert.equal((await page.request.put(`${API()}/${marta}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: { pv_actuels: 4 } } })).status(), 200);
    await retirer(page);
    await page.getByText('Cette fiche a changé').waitFor({ timeout: 15000 });
    const lecture = new RegExp(`/outils/swn/personnages/${marta}$`);
    await page.route(lecture, (r: Any) => r.fulfill({ status: 500, json: { statusCode: 500, error: 'Internal Server Error', message: 'panne inventée' } }));
    await page.getByRole('button', { name: 'Recharger' }).click();
    const reessayer = page.getByRole('button', { name: 'Réessayer' });
    await reessayer.waitFor({ timeout: 15000 });
    assert.equal(await pv(page), '7');
    await page.unroute(lecture);
    await reessayer.click();
    await reessayer.waitFor({ state: 'detached', timeout: 15000 });
    await page.getByText('Cette fiche a changé').waitFor({ state: 'detached', timeout: 15000 });
    assert.equal(await pv(page), '4');
    await ctx.close();
  });

  it('une écriture ratée reste dite, avec « Réessayer », même quand un geste suivant est enregistré', async () => {
    const { page, ctx } = await ouvrir();
    await page.route(/\/jeu$/, (r: Any) => r.fulfill({ status: 500, json: { statusCode: 500, error: 'Internal Server Error' } }));
    await retirer(page);
    await page.getByText(RIEN_ENREGISTRE).waitFor({ timeout: 15000 });
    assert.equal(await pv(page), '7');
    await page.unroute(/\/jeu$/);
    const ecrit = page.waitForResponse((x: Any) => x.url().endsWith('/jeu') && x.request().method() === 'PUT' && x.status() === 200);
    await retirer(page);
    await ecrit;
    assert.equal(await pv(page), '6');
    assert.equal(await page.getByText(RIEN_ENREGISTRE).count(), 1);
    assert.equal(await page.getByRole('button', { name: 'Réessayer' }).count(), 1);
    await ctx.close();
  });
});
