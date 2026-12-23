// ecrans: outil
// Browser test of kanevas-personnages-jouer, E-45 in play « Charges », rendering at 1440 px. Written from the docs (docs/systemes/outils/personnages-ecrans.md:
// each block has its family's colour, « objects and charges ochre »; tokens per object, « 6 / 8 », « utiliser », « recharger ») — not from the code.
// Seed « Éneria d'essai »: Marta Venn (Léa) carries a Pistolet d'essai with 10 charges. Failures caught: filled tokens in the page's text colour
// instead of the block's ochre; the object's name squeezed into a column of one letter by the tokens.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, startServer, type Any, type Server } from './harnais.test.ts';

describe('E-45 en jeu, Charges à 1440 px : jetons à la couleur de famille, nom lisible', { timeout: 400000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-charges-')), 'k.db') });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const l = (await (await a.page.request.get(`/api/univers/${univers}/outils/swn/personnages`)).json()) as Any;
    marta = l.personnages.find((p: Any) => p.nom === 'Marta Venn').id;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  async function ouvrir(scheme: 'light' | 'dark') {
    const c = await connecte(browser, srv.base, 'Léa');
    await c.page.emulateMedia({ colorScheme: scheme });
    await c.page.setViewportSize({ width: 1440, height: 1000 });
    await c.page.goto(`/univers/${univers}/outils/swn/personnages/${marta}`);
    await c.page.getByRole('list', { name: 'Charges' }).getByText('10 / 10').waitFor();
    return c;
  }

  it('un jeton plein de « Charges » a le fond de l’encre ocre des objets, pas celle du texte courant', async () => {
    const { page, ctx } = await ouvrir('light');
    const disque = page.getByRole('list', { name: 'Charges' }).getByRole('button', { name: "Charge 1 de Pistolet d'essai : disponible" }).locator('span, i, div').first();
    const fond = await disque.evaluate((e: Any) => getComputedStyle(e).backgroundColor);
    // light theme: objects' ink #6e540d
    assert.equal(fond, 'rgb(110, 84, 13)');
    await ctx.close();
  });

  it('thème sombre : le jeton plein est l’ocre clair des objets (#e6c766)', async () => {
    const { page, ctx } = await ouvrir('dark');
    const disque = page.getByRole('list', { name: 'Charges' }).getByRole('button', { name: "Charge 1 de Pistolet d'essai : disponible" }).locator('span, i, div').first();
    const fond = await disque.evaluate((e: Any) => getComputedStyle(e).backgroundColor);
    assert.equal(fond, 'rgb(230, 199, 102)');
    await ctx.close();
  });

  it('à 1440 px le nom « Pistolet d’essai » reste sur une ligne lisible, large d’au moins 100 px, sans défilement horizontal', async () => {
    const { page, ctx } = await ouvrir('light');
    const nom = page.getByRole('list', { name: 'Charges' }).getByText("Pistolet d'essai", { exact: true }).first();
    const boite = await nom.boundingBox();
    assert.ok(boite, 'le nom est affiché');
    assert.ok(boite.width >= 100, `nom trop étroit : ${boite.width}px`);
    assert.ok(boite.height <= 40, `nom sur plusieurs lignes : ${boite.height}px de haut`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'aucun débordement horizontal');
    await ctx.close();
  });
});
