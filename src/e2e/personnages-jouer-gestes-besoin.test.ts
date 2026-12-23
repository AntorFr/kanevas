// ecrans: outil
// Browser tests of kanevas-personnages-jouer (E-45 en jeu), complement of personnages-jouer-besoin.test.ts, written from the fiche's criterion and
// docs/ecrans.md « E-45 in play » (roles, states, criteria) — not from the code. Seed « Éneria d'essai »: Marta Venn (Léa), 7 hit points at most,
// strain max 11, a Pistolet d'essai with 10 charges, no Effort (not psychic); Orlan Pike without player; Mira GM; Roxane another member.
// Effort has no seeded character: its screen is not covered here.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, startServer, type Any, type Server } from './harnais.test.ts';

describe('E-45 jouer gestes besoin : valeurs saisies, conflit, refus, hors-ligne, charges, journal', { timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let dbPath = '';
  let univers = 0;
  let marta = 0;
  let orlan = 0;
  const base = () => `/univers/${univers}/outils/swn/personnages`;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;

  /** Back to a known state: Léa writes an empty state of play with the current version. */
  async function reinit(page: Any) {
    const v = (await (await page.request.get(`${API()}/${marta}`)).json()) as Any;
    const r = await page.request.put(`${API()}/${marta}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: {} } });
    assert.equal(r.status(), 200);
  }
  async function ouvrir(nom: string) {
    const c = await connecte(browser, srv.base, nom);
    await c.page.setViewportSize({ width: 834, height: 1100 });
    await reinit(c.page);
    await c.page.goto(`${base()}/${marta}`);
    await c.page.getByRole('textbox', { name: 'Points de vie' }).waitFor();
    return c;
  }
  const saisir = async (page: Any, texte: string) => {
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    await pv.fill(texte);
    await pv.press('Enter');
  };

  before(async () => {
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-jouer-gestes-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const ps = ((await (await a.page.request.get(API())).json()) as Any).personnages;
    marta = ps.find((p: Any) => p.nom === 'Marta Venn').id;
    orlan = ps.find((p: Any) => p.nom === 'Orlan Pike').id;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa tape 5 puis le journal dit « Points de vie changés » (une ligne de jeu de plus pour le MJ aussi)', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      saisir(page, '5'),
    ]);
    await page.reload();
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '5');
    await page.getByRole('tab', { name: 'Journal' }).click();
    await page.getByText('Points de vie changés').first().waitFor();
    await ctx.close();
  });

  it('bords : 0 PV tapé — la ligne « 0 PV : hors de combat » paraît et son « ? » déplie la règle sans survol', async () => {
    const { page, ctx } = await ouvrir('Léa');
    assert.equal(await page.getByText('0 PV : hors de combat').count(), 0);
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      saisir(page, '0'),
    ]);
    await page.getByText('0 PV : hors de combat').waitFor();
    const aide = page.locator('[role="status"], [role="alert"]').filter({ hasText: '0 PV : hors de combat' }).getByRole('button', { name: /^Aide/ });
    assert.equal(await aide.getAttribute('aria-expanded'), 'false');
    await aide.click();
    assert.equal(await aide.getAttribute('aria-expanded'), 'true');
    await ctx.close();
  });

  it('échec : 8 (au-delà du maximum 7) et « 2,5 » — la case revient à 7, « Entre 0 et 7. » paraît, aucune écriture ne part', async () => {
    const { page, ctx } = await ouvrir('Léa');
    const ecritures: string[] = [];
    page.on('request', (q: Any) => { if (q.method() === 'PUT' && q.url().endsWith('/jeu')) ecritures.push(q.url()); });
    for (const t of ['8', '2,5']) {
      await saisir(page, t);
      await page.getByText('Entre 0 et 7.').waitFor();
      assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '7', t);
      await page.reload();
      await page.getByRole('textbox', { name: 'Points de vie' }).waitFor();
    }
    assert.deepEqual(ecritures, []);
    await ctx.close();
  });

  it('bord : le maximum 7 lui-même est accepté sans message', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      page.getByRole('button', { name: 'Retirer un point de vie' }).click(),
    ]);
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      saisir(page, '7'),
    ]);
    assert.equal(await page.getByText('Entre 0 et 7.').count(), 0);
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '7');
    await ctx.close();
  });

  it('une sauvegarde, l’initiative et un nom d’arme se jouent d’un toucher, sans boîte de dialogue, et « Derniers jets » les compte', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await page.getByRole('button', { name: 'Sauvegarde : Physique' }).click();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).waitFor();
    await page.getByRole('button', { name: "Jet d'initiative" }).click();
    await page.getByRole('button', { name: /Derniers jets \(2\)/ }).waitFor();
    await page.getByRole('button', { name: "Pistolet d'essai", exact: true }).click();
    await page.getByRole('button', { name: /Derniers jets \(3\)/ }).waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    await ctx.close();
  });

  it('bord : « Lancer » reste désactivé tant qu’aucune caractéristique n’est choisie, avec « Choisissez une caractéristique. »', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await page.getByRole('button', { name: 'Bricolage', exact: true }).click();
    const boite = page.getByRole('dialog');
    await boite.getByText('Choisissez une caractéristique.').waitFor();
    assert.equal(await boite.getByRole('button', { name: 'Lancer' }).isDisabled(), true);
    await boite.getByRole('radio', { name: 'Intelligence' }).click();
    assert.equal(await boite.getByRole('button', { name: 'Lancer' }).isDisabled(), false);
    await ctx.close();
  });

  it('une charge touchée : « 9 / 10 » gardé au rechargement, puis « recharger » rend « 10 / 10 »', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      page.getByRole('button', { name: "Utiliser une charge : Pistolet d'essai" }).click(),
    ]);
    await page.getByText('9 / 10').first().waitFor();
    await page.reload();
    await page.getByText('9 / 10').first().waitFor();
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      page.getByText('recharger', { exact: true }).first().click(),
    ]);
    await page.getByText('10 / 10').first().waitFor();
    assert.equal(await page.getByText('recharger', { exact: true }).count(), 0, '« recharger » absent quand c’est plein');
    await ctx.close();
  });

  it('conflit : la fiche écrite entre-temps par la route — la valeur revient, « Cette fiche a changé » et « Recharger » paraissent, « Recharger » montre la nouvelle valeur', async () => {
    const { page, ctx } = await ouvrir('Léa');
    const v = (await (await page.request.get(`${API()}/${marta}`)).json()) as Any;
    const r = await page.request.put(`${API()}/${marta}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: { pv_actuels: 4 } } });
    assert.equal(r.status(), 200);
    await Promise.all([
      page.waitForResponse((x: Any) => x.url().endsWith('/jeu') && x.request().method() === 'PUT' && x.status() === 409),
      page.getByRole('button', { name: 'Retirer un point de vie' }).click(),
    ]);
    await page.getByText('Cette fiche a changé').waitFor();
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '7');
    await page.getByRole('button', { name: 'Recharger' }).click();
    await page.getByText('Cette fiche a changé').waitFor({ state: 'detached' });
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '4');
    await ctx.close();
  });

  it('hors-ligne : un jet marche encore ; un PV retiré revient avec « Connexion perdue — rien n’a été enregistré. » et « Réessayer »', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await ctx.setOffline(true);
    await page.getByRole('button', { name: 'Sauvegarde : Mentale' }).click();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).waitFor();
    await page.getByRole('button', { name: 'Retirer un point de vie' }).click();
    await page.getByText('Connexion perdue — rien n’a été enregistré.').or(page.getByText("Connexion perdue — rien n'a été enregistré.")).first().waitFor();
    await page.getByRole('button', { name: 'Réessayer' }).waitFor();
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '7');
    await ctx.setOffline(false);
    await ctx.close();
  });

  it('Mira, MJ, sur Orlan « sans joueur » : elle a les commandes de jeu ; Teo, non membre, a « Page introuvable. » sur Marta', async () => {
    const m = await connecte(browser, srv.base, 'Mira');
    await m.page.setViewportSize({ width: 834, height: 1100 });
    await m.page.goto(`${base()}/${orlan}`);
    await m.page.getByRole('button', { name: 'Retirer un point de vie' }).waitFor();
    await m.ctx.close();
    const r = await connecte(browser, srv.base, 'Teo');
    await r.page.goto(`${base()}/${marta}`);
    await r.page.getByText('Page introuvable.').waitFor();
    assert.equal(await r.page.getByRole('button', { name: 'Retirer un point de vie' }).count(), 0);
    await r.ctx.close();
  });

  it('refus réel : le lien de Léa défait en base entre-temps — sa valeur revient, « Vous ne pouvez pas modifier ce personnage. » paraît, − / + disparaissent, et le rechargement répond « Page introuvable. »', async () => {
    const { page, ctx } = await ouvrir('Léa');
    const db = new Database(dbPath);
    const lien = (db.prepare('SELECT compte_id FROM swn_personnages WHERE id = ?').get(marta) as Any).compte_id;
    try {
      db.prepare('UPDATE swn_personnages SET compte_id = NULL WHERE id = ?').run(marta);
      await page.getByRole('button', { name: 'Retirer un point de vie' }).click();
      await page.getByText('Vous ne pouvez pas modifier ce personnage.').waitFor();
      assert.equal(await page.getByRole('button', { name: 'Retirer un point de vie' }).count(), 0);
      assert.equal(await page.getByRole('button', { name: 'Ajouter un point de vie' }).count(), 0);
      assert.match(await page.locator('main').innerText(), /Points de vie\s+7\s+sur 7/);
      assert.equal((db.prepare('SELECT etat_jeu FROM swn_personnages WHERE id = ?').get(marta) as Any).etat_jeu, '{}', 'rien n’est écrit');
      await page.reload();
      await page.getByText('Page introuvable.').waitFor();
    } finally {
      db.prepare('UPDATE swn_personnages SET compte_id = ? WHERE id = ?').run(lien, marta);
      db.close();
    }
    await ctx.close();
  });
});
