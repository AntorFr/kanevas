// ecrans: outil, historique, fiche
// Vérification indépendante de kanevas-personnages-gerer, écrite depuis la fiche et la doc (P-55, P-57, B-183, B-184, B-193, R-4, R-13) :
// ce que la personne voit. Les effets (droits, 404, lignes de journal) sont prouvés à leur porte par routes-personnages-gerer-*.test.ts.
// Écrans : E-9 (fiche de la base, lien « Ouvrir le personnage »), E-45 (menu du MJ), E-24 (historique).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, skipBrowser, startServer, texte, type Any, type Server } from './harnais.test.ts';

describe('E-45 géré, vérification : lien depuis la base, mode Joueur, offres du menu, E-24', { skip: skipBrowser, timeout: 400000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  let orlan = 0;
  let fiche = 0;
  let antor: Any;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;
  const base = () => `/univers/${univers}/outils/swn/personnages`;
  const ecrit = async (m: string, url: string, data?: unknown) => {
    const r = await antor.page.request.fetch(`${srv.base}${url}`, { method: m, ...(data === undefined ? {} : { data }) });
    assert.ok(r.status() < 300, `${m} ${url} -> ${r.status()} ${await r.text()}`);
  };

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-pers-verif-')), 'k.db') });
    browser = await launch();
    antor = await connecte(browser, srv.base, 'Antor');
    const us = (await (await antor.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const l = (await (await antor.page.request.get(API())).json()) as Any;
    marta = l.personnages.find((p: Any) => p.nom === 'Marta Venn').id;
    orlan = l.personnages.find((p: Any) => p.nom === 'Orlan Pike').id;
    const fs = (await (await antor.page.request.get(`/api/univers/${univers}/fiches?type=personnage`)).json()) as Any;
    fiche = fs.fiches.find((f: Any) => f.titre === 'Marta Venn').id;
  }, { timeout: 120000 });
  after(async () => { await antor?.ctx.close(); await browser?.close(); srv?.stop(); });

  const ouvre = async (compte: string) => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: 834, height: 1100 });
    return c;
  };

  it('E-9 : « Ouvrir le personnage » se lit sur la fiche « Marta Venn » pour Léa liée et mène à E-45 ; le MJ en mode Joueur n’en a aucune trace', async () => {
    await ecrit('PUT', `${API()}/${marta}/fiche`, { ficheId: fiche });
    const lea = await ouvre('Léa');
    await lea.page.goto(`/univers/${univers}/fiche/${fiche}`);
    await lea.page.getByRole('heading', { name: 'Marta Venn' }).first().waitFor();
    const lien = lea.page.getByRole('link', { name: 'Ouvrir le personnage' });
    await lien.waitFor();
    await lien.click();
    await lea.page.waitForURL(new RegExp(`/outils/swn/personnages/${marta}$`));
    await lea.page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await lea.ctx.close();

    // Mira, MJ, voit le lien ; en mode Joueur (ni liée ni MJ à cet instant) elle n'en a plus aucune trace
    const mira = await ouvre('Mira');
    await mira.page.goto(`/univers/${univers}/fiche/${fiche}`);
    await mira.page.getByRole('heading', { name: 'Marta Venn' }).first().waitFor();
    await mira.page.getByRole('link', { name: 'Ouvrir le personnage' }).waitFor();
    await mira.page.getByRole('radio', { name: 'Mode Joueur' }).click();
    await mira.page.getByRole('link', { name: 'Ouvrir le personnage' }).waitFor({ state: 'detached' });
    assert.ok(!(await texte(mira.page)).includes('Ouvrir le personnage'));
    await mira.ctx.close();
    await ecrit('PUT', `${API()}/${marta}/fiche`, { ficheId: null });
  });

  it('E-45 : « Qui joue ce personnage ? » offre les membres de l\'univers et « Personne », pas un compte étranger', async () => {
    const { page, ctx } = await ouvre('Mira');
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await page.getByRole('button', { name: 'Menu du MJ' }).click();
    await page.getByRole('menuitem', { name: /Qui joue ce personnage/ }).click();
    await page.getByRole('option', { name: /Personne/ }).waitFor();
    const noms = (await page.getByRole('option').allInnerTexts()).map((t: string) => t.trim().toLowerCase());
    for (const attendu of ['lea', 'roxane', 'mira', 'antor']) {
      assert.ok(noms.some((n: string) => n.includes(attendu)), `${attendu} absent des offres : ${noms.join(' | ')}`);
    }
    assert.ok(!noms.some((n: string) => n.includes('teo')), `Teo n'est pas membre : ${noms.join(' | ')}`);
    assert.equal(noms.length, 5, noms.join(' | '));
    await ctx.close();
  });

  it('E-45 : le MJ en mode Joueur lié à un personnage n\'a pas « Menu du MJ », garde « Plus d\'actions »', async () => {
    await ecrit('PUT', `${API()}/${orlan}/joueur`, { compteId: ((await (await antor.page.request.get(`/api/univers/${univers}/membres`)).json()) as Any[])
      .find((m: Any) => m.username === 'mira').compteId });
    const { page, ctx } = await ouvre('Mira');
    await page.goto(`${base()}/${orlan}`);
    await page.getByRole('heading', { name: 'Orlan Pike' }).waitFor();
    await page.getByRole('button', { name: 'Menu du MJ' }).waitFor();
    await page.getByRole('radio', { name: 'Mode Joueur' }).click();
    await page.getByRole('button', { name: 'Menu du MJ' }).waitFor({ state: 'detached' });
    assert.equal(await page.getByRole('button', { name: 'Menu du MJ' }).count(), 0);
    await page.getByRole('button', { name: 'Plus d’actions' }).waitFor();
    await ctx.close();
  });

  it('E-24 : le personnage supprimé s\'y nomme par son nom avec sa valeur avant, sans « Restaurer »', async () => {
    await ecrit('DELETE', `${API()}/${orlan}`);
    const { page, ctx } = await ouvre('Mira');
    await page.goto(`/univers/${univers}/historique`);
    await page.getByText('Personnage supprimé').first().waitFor();
    await page.getByText('Personnage supprimé').first().click();
    await page.getByText('Niveau').first().waitFor();
    const corps = await texte(page);
    assert.match(corps, /Orlan Pike/);
    assert.match(corps, /Niveau/);
    assert.equal(await page.getByRole('button', { name: /Restaurer/ }).count(), 0);
    assert.ok(!/Restaurer/.test(corps), 'aucun « Restaurer » pour un personnage');
    await ctx.close();
  });
});
