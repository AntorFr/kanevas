// ecrans: outil
// Browser test of kanevas-personnages-socle-ecran (E-45 in reading), written from the exit criterion and docs/ecrans.md
// « E-45 in reading » — not from the code. Stub world with the seed (Marta Venn linked to Léa, Orlan Pike without a player).
// The effects (who reads what, the 404s) are proved at their door: src/outils/swn/routes-personnages.test.ts.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, skipBrowser, startServer, texte, type Any, type Server } from './harnais.test.ts';

describe('E-45 en lecture : liste, page, onglets, journal', { skip: skipBrowser, timeout: 400000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  let orlan = 0;
  const base = () => `/univers/${univers}/outils/swn/personnages`;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;
  const ouvre = async (compte: string, w = 834, h = 1100) => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: w, height: h });
    return c;
  };
  const sansDebordement = (page: Any) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-pers-')), 'k.db') });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const l = (await (await a.page.request.get(API())).json()) as Any;
    marta = l.personnages.find((p: Any) => p.nom === 'Marta Venn').id;
    orlan = l.personnages.find((p: Any) => p.nom === 'Orlan Pike').id;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa : le menu offre « Personnages », la liste ne montre que Marta Venn, sa page lit les compétences', async () => {
    const { page, ctx } = await ouvre('Léa');
    await page.goto(`/univers/${univers}`);
    await page.goto(base());
    await page.getByRole('heading', { name: 'Personnages' }).waitFor();
    await page.getByRole('link', { name: /Marta Venn/ }).waitFor();
    const corps = await texte(page);
    assert.doesNotMatch(corps, /Orlan Pike/);
    assert.doesNotMatch(corps, /Sans joueur/);
    assert.doesNotMatch(corps, /Nouveau personnage/);
    await page.getByRole('link', { name: /Marta Venn/ }).click();
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await page.getByRole('group', { name: /Force|Dextérité/ }).first().waitFor();
    const f = await texte(page);
    assert.match(f, /compétences/i);
    assert.match(f, /attributs/i);
    assert.ok(await sansDebordement(page), 'pas de défilement latéral à 834 px');
    await ctx.close();
  });

  it('MJ : la liste porte les deux, Orlan « Sans joueur » ; l\'adresse d\'Orlan est lisible', async () => {
    const { page, ctx } = await ouvre('Antor');
    await page.goto(base());
    await page.getByRole('link', { name: /Orlan Pike/ }).waitFor();
    const corps = await texte(page);
    assert.match(corps, /Marta Venn/);
    assert.match(corps, /Sans joueur/);
    await page.getByRole('link', { name: /Orlan Pike/ }).click();
    await page.getByRole('heading', { name: 'Orlan Pike' }).waitFor();
    await ctx.close();
  });

  it('Léa : la page d\'Orlan (sans joueur), un id inconnu et un id non numérique disent « Page introuvable. » sans rien révéler', async () => {
    const { page, ctx } = await ouvre('Léa');
    for (const id of [String(orlan), '999999', 'abc']) {
      await page.goto(`${base()}/${id}`);
      await page.getByText('Page introuvable.').waitFor();
      const c = await texte(page);
      assert.doesNotMatch(c, /Orlan|Marta/);
    }
    await ctx.close();
  });

  it('liste vide (valeur inventée : le bouchon ne connecte pas Roxane) : « Aucun personnage pour l\'instant. », aucun bouton', async () => {
    const { page, ctx } = await ouvre('Léa');
    await page.route(new RegExp(`${API()}$`), (r: Any) => r.fulfill({ json: { personnages: [] } }));
    await page.goto(base());
    await page.getByText("Aucun personnage pour l'instant.").waitFor();
    assert.equal(await page.getByRole('button').filter({ hasText: /Nouveau personnage/ }).count(), 0);
    await ctx.close();
  });

  it('onglets : ?onglet= inconnu ou « Pouvoirs psy » non psychique ouvre « Fiche » ; Équipement et Journal se lisent ; aucun geste', async () => {
    const { page, ctx } = await ouvre('Léa');
    for (const o of ['nimporte', 'psy']) {
      await page.goto(`${base()}/${marta}?onglet=${o}`);
      await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
      assert.equal(await page.getByRole('tab', { name: 'Fiche' }).getAttribute('aria-selected'), 'true', o);
      assert.equal(await page.getByRole('tab', { name: 'Pouvoirs psy' }).count(), 0);
    }
    await page.getByRole('tab', { name: 'Équipement' }).click();
    await page.getByRole('tabpanel').waitFor();
    await page.getByRole('tab', { name: 'Journal' }).click();
    await page.getByRole('list', { name: 'Journal du personnage' }).waitFor();
    assert.match(await texte(page), /Création du personnage/);
    const boutons = await page.getByRole('button').allInnerTexts();
    for (const b of boutons) assert.doesNotMatch(b, /Lancer|Prendre|Acheter|Passer au niveau|Nouveau personnage/);
    await ctx.close();
  });

  it('« ? » d\'une compétence déplie sa description en ligne (aria-expanded) et se replie', async () => {
    const { page, ctx } = await ouvre('Léa');
    await page.goto(`${base()}/${marta}`);
    const aide = page.getByRole('button', { name: /^Aide : / }).first();
    await aide.waitFor();
    assert.equal(await aide.getAttribute('aria-expanded'), 'false');
    await aide.click();
    assert.equal(await aide.getAttribute('aria-expanded'), 'true');
    await aide.click();
    assert.equal(await aide.getAttribute('aria-expanded'), 'false');
    await ctx.close();
  });

  it('erreurs : la liste en erreur puis « Réessayer » ; la page « Impossible de calculer ce personnage. » ; le journal en erreur laisse « Fiche » lisible', async () => {
    const { page, ctx } = await ouvre('Léa');
    let cas = 0;
    await page.route(`**${API()}`, (r: Any) => (cas++ === 0 ? r.fulfill({ status: 500, body: '{}', contentType: 'application/json' }) : r.continue()));
    await page.goto(base());
    await page.getByText('Impossible de charger les personnages.').waitFor();
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await page.getByRole('link', { name: /Marta Venn/ }).waitFor();

    let n = 0;
    await page.route(new RegExp(`${API()}/${marta}$`), (r: Any) => (n++ === 0 ? r.fulfill({ status: 500, body: '{}', contentType: 'application/json' }) : r.continue()));
    await page.goto(`${base()}/${marta}`);
    await page.getByText('Impossible de calculer ce personnage.').waitFor();
    assert.doesNotMatch(await texte(page), /Connexion perdue/);
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();

    await page.route(new RegExp(`${API()}/${marta}/journal`), (r: Any) => r.fulfill({ status: 500, body: '{}', contentType: 'application/json' }));
    await page.getByRole('tab', { name: 'Journal' }).click();
    await page.getByText('Impossible de charger le journal.').waitFor();
    await page.getByRole('tab', { name: 'Fiche' }).click();
    await page.getByRole('group', { name: /Force|Dextérité/ }).first().waitFor();
    await ctx.close();
  });

  it('hors-ligne : la liste et la page disent « Connexion perdue. » ; page lue puis connexion perdue : la page reste, « Connexion perdue. » en tête', async () => {
    const { page, ctx } = await ouvre('Léa');
    await page.goto(`/univers/${univers}`);
    await ctx.setOffline(true);
    await page.evaluate((u: string) => { window.history.pushState({}, '', u); window.dispatchEvent(new PopStateEvent('popstate')); }, base());
    const titre = page.getByRole('heading', { name: 'Connexion perdue.' });
    await titre.waitFor();
    await page.getByText(/Ce que vous voyez peut être dépassé/).waitFor();
    assert.equal(await titre.count(), 1);
    assert.doesNotMatch(await texte(page), /Impossible de calculer/);
    await ctx.setOffline(false);

    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await ctx.setOffline(true);
    await page.getByRole('tab', { name: 'Journal' }).click();
    const messageOnglet = page.getByRole('tabpanel').getByText('Connexion perdue.', { exact: true });
    const alerteTete = page.locator('.personnage-page > .alerte').getByText('Connexion perdue.', { exact: true });
    await messageOnglet.waitFor();
    await alerteTete.waitFor();
    await page.getByText(/Ce que vous voyez peut être dépassé/).waitFor();
    assert.equal(await messageOnglet.count(), 1);
    assert.equal(await alerteTete.count(), 1);
    assert.doesNotMatch(await texte(page), /Impossible de charger le journal/);
    await page.getByRole('tab', { name: 'Fiche' }).click();
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await ctx.close();
  });

  it('valeurs inventées : perime, équipement et talents vides, création vide, journal vide, 80 caractères et 40 lignes sans débordement', async () => {
    const { page, ctx } = await ouvre('Léa');
    const reel = (await (await page.request.get(`${API()}/${marta}`)).json()) as Any;
    const long = 'N'.repeat(80);
    const vue = JSON.parse(JSON.stringify(reel));
    vue.nom = long;
    vue.perime = true;
    vue.fiche.equipement = Array.from({ length: 40 }, (_, i) => ({ ligne: i, nom: `Objet ${i}`, qte: 1, etat: 'range', enc: 1, charges: null, mods: [], resume: null, description: null }));
    vue.fiche.talents = [];
    vue.fiche.creation = { methode: null, attributs: null, des_attributs: null, mode_historique: null, loisir: null };
    await page.route(new RegExp(`${API()}/${marta}$`), (r: Any) => r.fulfill({ json: vue }));
    await page.route(new RegExp(`${API()}/${marta}/journal`), (r: Any) => r.fulfill({ json: { lignes: [] } }));
    await page.goto(`${base()}/${marta}?onglet=equipement`);
    await page.getByText('Le catalogue a changé depuis le dernier enregistrement.').waitFor();
    await page.getByText('Objet 39').waitFor();
    assert.ok(await sansDebordement(page), 'équipement long à 834 px');
    await page.getByRole('tab', { name: 'Talents et classe' }).click();
    await page.getByText('Aucun talent pris.').waitFor();
    await page.getByRole('tab', { name: 'Création' }).click();
    await page.getByText('Aucun choix enregistré.').waitFor();
    await page.getByRole('tab', { name: 'Journal' }).click();
    await page.getByText('Aucune ligne.').waitFor();
    vue.fiche.equipement = [];
    await page.goto(`${base()}/${marta}?onglet=equipement`);
    await page.getByText('Aucun objet.').waitFor();
    await ctx.close();
  });

  it('journal : 100 lignes puis « Charger la suite » ; un échec garde les lignes ; un geste inconnu se lit « inconnu »', async () => {
    const { page, ctx } = await ouvre('Léa');
    const ligne = (id: number, geste: string | null) => ({ id, date: '2026-12-01T10:00:00.000Z', auteur: { nom: 'Léa' }, geste });
    const premiere = Array.from({ length: 100 }, (_, i) => ligne(500 - i, i === 0 ? 'geste_futur' : 'jeu'));
    let suite = 0;
    await page.route(new RegExp(`${API()}/${marta}/journal`), (r: Any) => {
      if (!r.request().url().includes('avant=')) return r.fulfill({ json: { lignes: premiere } });
      return suite++ === 0 ? r.fulfill({ status: 500, body: '{}', contentType: 'application/json' }) : r.fulfill({ json: { lignes: [ligne(400, 'xp')] } });
    });
    await page.goto(`${base()}/${marta}?onglet=journal`);
    await page.getByRole('button', { name: 'Charger la suite' }).waitFor();
    assert.match(await texte(page), /inconnu/);
    assert.equal(await page.getByRole('list', { name: 'Journal du personnage' }).locator('> li').count(), 100);
    await page.getByRole('button', { name: 'Charger la suite' }).click();
    await page.getByText('Impossible de charger le journal.').waitFor();
    assert.equal(await page.getByRole('list', { name: 'Journal du personnage' }).locator('> li').count(), 100);
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await page.getByText('Expérience').waitFor();
    assert.equal(await page.getByRole('list', { name: 'Journal du personnage' }).locator('> li').count(), 101);
    await ctx.close();
  });
  it('maquette e45 : attribut = score, nom, modificateur ; Armes dans Combat ; Création à 390 px sans débordement', async () => {
    const { page, ctx } = await ouvre('Léa', 1440, 1000);
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    const cases = await page.locator('.case-valeur.attribut').first().evaluate((e: Any) => [...e.children].filter((c: Any) => !c.classList.contains('visuellement-cache')).map((c: Any) => c.className));
    assert.deepEqual(cases, ['case-valeur-valeur', 'case-valeur-nom', 'case-valeur-sec']);
    const titres = (await page.locator('.personnage-page .bloc-famille > h2').allTextContents()).map((t: string) => t.trim());
    assert.ok(titres.includes('Combat'));
    assert.ok(!titres.includes('Armes'), 'les armes sont dans le bloc Combat');
    for (const theme of ['clair', 'sombre']) {
      await page.emulateMedia({ colorScheme: theme === 'clair' ? 'light' : 'dark' });
      await page.setViewportSize({ width: 390, height: 900 });
      await page.goto(`${base()}/${marta}?onglet=creation`);
      await page.getByRole('tab', { name: 'Création', selected: true }).waitFor();
      assert.ok(await sansDebordement(page), `pas de défilement latéral à 390 px (${theme})`);
      const ok = await page.evaluate(() => [...document.querySelectorAll('.ligne-valeur-nom')].every((n) => (n as HTMLElement).getBoundingClientRect().width >= 40));
      assert.ok(ok, `libellés lisibles à 390 px (${theme})`);
    }
    await ctx.close();
  });
});
