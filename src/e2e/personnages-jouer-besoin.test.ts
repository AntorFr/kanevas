// ecrans: outil
// Browser test of kanevas-personnages-jouer (E-45 en jeu), written from the fiche's exit criterion — « la joueuse touche un nom de compétence,
// voit le résultat, retire des PV et recharge la page : la valeur est gardée » — and docs/parcours.md P-50. The effects (state kept, journal
// line, refusals) are proved at their door in src/outils/swn/routes-personnages-jouer-besoin.test.ts; here only what Léa sees.
// Seed: Marta Venn (linked to Léa), 7 hit points at most, skills Bricolage, Conduite, Furtivité, Visée (no « Pilotage » in the seed).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

describe('E-45 jouer besoin : un jet par son nom, des PV retirés et gardés au rechargement', { skip: skipBrowser, timeout: 400000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  const base = () => `/univers/${univers}/outils/swn/personnages`;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-jouer-besoin-')), 'k.db') });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    marta = ((await (await a.page.request.get(API())).json()) as Any).personnages.find((p: Any) => p.nom === 'Marta Venn').id;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa touche « Visée » : le résultat paraît dans « Derniers jets » sans qu’aucune requête ne parte, et le rechargement le vide', async () => {
    const c = await connecte(browser, srv.base, 'Léa');
    const page = c.page;
    await page.setViewportSize({ width: 834, height: 1100 });
    await page.goto(`${base()}/${marta}`);
    assert.equal(await page.getByRole('button', { name: /lancer/i }).count(), 0, 'aucun bouton de dé sur la fiche');
    await page.getByRole('button', { name: 'Visée', exact: true }).click();
    const boite = page.getByRole('dialog');
    await boite.getByRole('radio', { name: 'Dextérité' }).click();
    const requetes: string[] = [];
    page.on('request', (q: Any) => { if (q.url().includes('/api/')) requetes.push(`${q.method()} ${q.url()}`); });
    await boite.getByRole('button', { name: 'Lancer' }).click();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).click();
    const panneau = page.getByRole('region', { name: 'Derniers jets' });
    await panneau.getByText('Visée · Dextérité').waitFor();
    assert.equal(await panneau.getByLabel(/^Total : \d+$/).count(), 1);
    assert.deepEqual(requetes, []);
    await page.reload();
    await page.getByRole('button', { name: /Derniers jets \(0\)/ }).waitFor();
    await c.ctx.close();
  });

  it('Léa retire un point de vie : 6 s’affiche, la réponse est reçue, et 6 reste après le rechargement', async () => {
    const c = await connecte(browser, srv.base, 'Léa');
    const page = c.page;
    await page.setViewportSize({ width: 834, height: 1100 });
    await page.goto(`${base()}/${marta}`);
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    assert.equal(await pv.inputValue(), '7');
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      page.getByRole('button', { name: 'Retirer un point de vie' }).click(),
    ]);
    assert.equal(await pv.inputValue(), '6');
    await page.reload();
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '6');
    await c.ctx.close();
  });

  it('Léa dont le lien est défait entre-temps (la porte répond 404, valeur inventée : le lien ne se défait pas à l’écran) : sa valeur revient et « Vous ne pouvez pas modifier ce personnage. » paraît', async () => {
    const c = await connecte(browser, srv.base, 'Léa');
    const page = c.page;
    await page.setViewportSize({ width: 834, height: 1100 });
    await page.goto(`${base()}/${marta}`);
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    await pv.waitFor();
    const avant = await pv.inputValue();
    await page.route(new RegExp(`${API()}/${marta}/jeu$`), (r: Any) => r.fulfill({ status: 404, json: { statusCode: 404, error: 'Not Found', message: 'Route not found' } }));
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.status() === 404),
      page.getByRole('button', { name: 'Retirer un point de vie' }).click(),
    ]);
    await page.getByText('Vous ne pouvez pas modifier ce personnage.').waitFor();
    assert.match(avant, /^[67]$/, 'valeur enregistrée avant le geste (7, ou 6 si le test précédent a joué)');
    assert.match(await page.locator('main').innerText(), new RegExp(`Points de vie\\s+${avant}\\s+sur 7`), 'la valeur enregistrée est revenue');
    await c.ctx.close();
  });
});
