// ecrans: outil
// Browser test of kanevas-personnages-monter-conformite (B-197, E-45 header), written from the fiche's exit criterion and
// docs/systemes/outils/personnages-monter.md « The rules mark ». The lines themselves are proved at the module and at the route.
// The broken character and its catalogue are written in the server's database: the seed's two characters stay as they are.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { openDb } from '../db/db.js';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

describe('E-45, la marque « Conforme aux règles »', { skip: skipBrowser, timeout: 400000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  let rompu = 0;
  const fichier = join(mkdtempSync(join(tmpdir(), 'kanevas-conformite-')), 'k.db');
  const page45 = (id: number) => `/univers/${univers}/outils/swn/personnages/${id}`;

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: fichier });
    browser = await launch();
    const db = openDb(fichier);
    try {
      const un = (sql: string, ...a: unknown[]) => db.prepare(sql).get(...a) as Any;
      univers = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id;
      marta = un("SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id;
      const l = un('SELECT * FROM swn_personnages WHERE id = ?', marta);
      const histoire = JSON.parse(l.histoire);
      histoire.identite = { nom: 'Sile Varo' };
      histoire.niveaux = [
        { niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'conduite' }], des: [3, 4] },
        { niveau: 3, achats: [{ type: 'competence', id: 'bagarre' }], des: [2, 5, 6] },
      ];
      rompu = Number(db.prepare(`INSERT INTO swn_personnages
        (univers_id, cle, compte_id, histoire, etat_jeu, xp, credits, version_reglages, version_catalogue, resultat)
        VALUES (?, 'sile-varo', ?, ?, '{}', 7, 10, ?, ?, ?)`)
        .run(univers, l.compte_id, JSON.stringify(histoire), l.version_reglages, l.version_catalogue, l.resultat).lastInsertRowid);
      const c = un("SELECT donnees FROM swn_catalogue_competences WHERE univers_id = ? AND cle = 'bagarre'", univers);
      db.prepare("UPDATE swn_catalogue_competences SET donnees = ? WHERE univers_id = ? AND cle = 'bagarre'")
        .run(JSON.stringify({ ...JSON.parse(c.donnees), psychique: true }), univers);
    } finally {
      db.close();
    }
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa lit « Conforme aux règles » sur Marta, ouvre le texte et le ferme par Échap, un second appui ou un appui dehors', async () => {
    const { page, ctx } = await connecte(browser, srv.base, 'Léa');
    await page.setViewportSize({ width: 834, height: 1100 });
    await page.goto(page45(marta));
    const marque = page.getByRole('button', { name: 'Conforme aux règles', exact: true });
    await marque.waitFor();
    assert.equal(await marque.textContent(), '✓ Conforme aux règles');
    const panneau = page.getByRole('dialog', { name: 'Conforme aux règles' });
    await marque.click();
    await panneau.getByText("Chaque niveau tient sur le catalogue et les règles d'aujourd'hui.").waitFor();
    await panneau.getByText("Les niveaux d'avant une base importée ne sont pas vérifiés.").waitFor();
    await page.keyboard.press('Escape');
    await panneau.waitFor({ state: 'detached' });
    assert.equal(await marque.evaluate((e: Any) => e === e.ownerDocument.activeElement), true, 'focus back on the mark');
    await marque.click();
    await panneau.waitFor();
    await marque.click();
    await panneau.waitFor({ state: 'detached' });
    await marque.click();
    await panneau.waitFor();
    await page.getByRole('heading', { level: 1 }).click();
    await panneau.waitFor({ state: 'detached' });
    await ctx.close();
  });

  it('le personnage rompu dit « 1 problème de règles » et sa ligne', async () => {
    const { page, ctx } = await connecte(browser, srv.base, 'Léa');
    await page.setViewportSize({ width: 834, height: 1100 });
    await page.goto(page45(rompu));
    const marque = page.getByRole('button', { name: '1 problème de règles', exact: true });
    await marque.waitFor();
    assert.equal(await marque.textContent(), '⚠ 1 problème de règles');
    await marque.click();
    const panneau = page.getByRole('dialog', { name: 'Problèmes de règles' });
    await panneau.getByText("Le niveau 3 achète Bagarre-0, qui n'est plus possible.").waitFor();
    await panneau.getByText('Jouer à la table n\'est pas touché.').waitFor();
    await ctx.close();
  });

  it('sous pointeur grossier, la marque fait 44 px et son panneau reste dans la fenêtre', async () => {
    const ctx = await browser.newContext({ baseURL: srv.base, hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto('/connexion-bouchon');
    await page.getByRole('button', { name: /^Se connecter en tant que Léa$/i }).click();
    await page.waitForURL((u: Any) => !u.pathname.startsWith('/connexion'));
    await page.goto(page45(rompu));
    const marque = page.getByRole('button', { name: '1 problème de règles', exact: true });
    await marque.waitFor();
    assert.ok((await marque.boundingBox()).height >= 44);
    await marque.tap();
    const boite = await page.getByRole('dialog', { name: 'Problèmes de règles' }).boundingBox();
    assert.ok(boite.x >= 0 && boite.x + boite.width <= 390, `panel ${boite.x}+${boite.width}`);
    await ctx.close();
  });
});
