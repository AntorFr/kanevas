// ecrans: outil
// Browser test of kanevas-personnages-jouer-ecran (E-45 in play), written from the fiche's exit criterion and docs/ecrans.md
// « E-45 in play ». The effects (the state kept, the journal line, the refusals) are proved at their door: the route tests of
// `PUT …/jeu`. Here only what the person sees. Seed: Marta Venn (linked to Léa), 7 hit points at most (hand-written figure).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, skipBrowser, startServer, texte, type Any, type Server } from './harnais.test.ts';

describe('E-45 en jeu : jets par les noms, points de vie, Effort et charges', { skip: skipBrowser, timeout: 400000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  const base = () => `/univers/${univers}/outils/swn/personnages`;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;
  const ouvre = async (compte: string) => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: 834, height: 1100 });
    return c;
  };

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-jouer-')), 'k.db') });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const l = (await (await a.page.request.get(API())).json()) as Any;
    marta = l.personnages.find((p: Any) => p.nom === 'Marta Venn').id;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa touche « Pilotage », choisit une caractéristique et lance : le jet paraît avec ses dés et son total, aucune requête ne part, le rechargement vide le panneau', async () => {
    const { page, ctx } = await ouvre('Léa');
    // valeur inventée : Marta n'a pas appris Pilotage dans la graine ; la compétence est ajoutée à la réponse de la porte
    await page.route(new RegExp(`${API()}/${marta}$`), async (r: Any) => {
      if (r.request().method() !== 'GET') return r.continue();
      const rep = await r.fetch();
      const j = (await rep.json()) as Any;
      j.fiche.competences.push({ cle: 'pilotage', nom: 'Pilotage', niveau: 0, psychique: false, resume: null, description: null });
      await r.fulfill({ response: rep, json: j });
    });
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('button', { name: 'Pilotage', exact: true }).click();
    const boite = page.getByRole('dialog');
    await boite.getByText('Choisissez une caractéristique.').waitFor();
    assert.equal(await boite.getByRole('button', { name: 'Lancer' }).getAttribute('aria-disabled'), 'true');
    await boite.getByRole('radio', { name: 'Dextérité' }).click();
    const requetes: string[] = [];
    page.on('request', (q: Any) => requetes.push(`${q.method()} ${q.url()}`));
    await boite.getByRole('button', { name: 'Lancer' }).click();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).click();
    const panneau = page.getByRole('region', { name: 'Derniers jets' });
    await panneau.getByText('Pilotage · Dextérité').waitFor();


    assert.equal(await panneau.getByLabel(/^Total : \d+$/).count(), 1);
    assert.equal(await panneau.locator('[aria-label$="gardé"]').count(), 2, 'deux dés gardés');
    assert.deepEqual(requetes, [], 'aucune requête pendant le jet');
    // B-178 : « Compétences » est une seule liste alphabétique, les non apprises comprises ; une non apprise (« Bagarre », de la
    // graine) est à la troisième encre avec « −1 » et aucun point, et son nom lance comme les autres, à −1.
    const liste = page.getByRole('list', { name: 'Compétences' });
    const noms = await liste.locator('button.nom-jet').allInnerTexts();
    assert.deepEqual(noms, [...noms].sort((a, b) => a.localeCompare(b, 'fr')), 'une seule liste alphabétique');
    const ligne = liste.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Bagarre', exact: true }) });
    assert.equal(await ligne.getByRole('img', { name: 'non appris' }).count(), 1);
    assert.equal(await ligne.locator('.niveau-chiffre').innerText(), '−1');
    const encre = await ligne.getByRole('button', { name: 'Bagarre', exact: true }).evaluate((e: Any) => {
      const temoin = e.ownerDocument.createElement('span');
      temoin.style.color = 'var(--pj-encre-3)';
      e.closest('.bloc-famille').append(temoin);
      const vu = [e, temoin].map((x: Any) => e.ownerDocument.defaultView.getComputedStyle(x).color);
      temoin.remove();
      return vu;
    });
    assert.equal(encre[0], encre[1], 'troisième encre');
    await page.getByRole('button', { name: 'Replier' }).click();
    await ligne.getByRole('button', { name: 'Bagarre', exact: true }).click();
    await boite.getByRole('radio', { name: 'Force' }).click();
    await boite.getByRole('button', { name: 'Lancer' }).click();
    await page.getByRole('button', { name: /Derniers jets \(2\)/ }).click();
    await panneau.getByText('Bagarre · Force').waitFor();
    assert.match(await panneau.innerText(), /Bagarre −1/);
    assert.deepEqual(requetes, [], 'aucune requête pendant le jet');
    await page.reload();
    await page.getByRole('button', { name: /Derniers jets \(0\)/ }).click();
    await page.getByText('Aucun jet pour l’instant.').waitFor();
    await ctx.close();
  });

  it('Léa saisit 5 points de vie et quitte la case : 5 reste après rechargement, le journal dit « Points de vie changés » (7 → 5) ; 30 est refusé', async () => {
    const { page, ctx } = await ouvre('Léa');
    await page.goto(`${base()}/${marta}`);
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    await pv.fill('30');
    await pv.blur();
    await page.getByText('Entre 0 et 7.').waitFor();
    assert.equal(await pv.inputValue(), '7');
    await pv.fill('5');
    await Promise.all([page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.status() === 200), pv.press('Enter')]);
    await page.reload();
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '5');
    await page.getByRole('tab', { name: 'Journal' }).click();
    await page.getByText('Points de vie changés').first().waitFor();
    assert.match(await texte(page), /Points de vie : 7[\s\S]*Points de vie : 5/);
    await ctx.close();
  });

  it('Léa : à 0 PV la ligne rouge « 0 PV : hors de combat » paraît et son « ? » déplie la règle en ligne', async () => {
    const { page, ctx } = await ouvre('Léa');
    await page.goto(`${base()}/${marta}`);
    // Marta n'est pas psychique : pas de bloc Effort, donc aucun « + scène » (la graine n'a aucun personnage psychique)
    assert.equal(await page.getByRole('button', { name: '+ scène' }).count(), 0);
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    await pv.fill('0');
    await pv.press('Enter');
    await page.getByText('0 PV : hors de combat').waitFor();
    await page.getByRole('button', { name: 'Aide : 0 PV' }).click();
    await page.getByRole('region', { name: 'Aide' }).waitFor();
    await ctx.close();
  });

  it('Léa : un jeton de charge touché donne « 9 / 10 », gardé au rechargement ; « recharger » rend « 10 / 10 »', async () => {
    const { page, ctx } = await ouvre('Léa');
    await page.goto(`${base()}/${marta}`);
    const cadre = page.getByRole('list', { name: 'Charges' });
    await cadre.getByText('10 / 10').waitFor();
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.status() === 200),
      cadre.getByRole('button', { name: 'Charge 10 de Pistolet d\'essai : disponible' }).click(),
    ]);
    await cadre.getByText('9 / 10').waitFor();
    await page.reload();
    await page.getByRole('list', { name: 'Charges' }).getByText('9 / 10').waitFor();
    await page.getByRole('list', { name: 'Charges' }).getByRole('button', { name: /^Recharger/ }).click();
    await page.getByRole('list', { name: 'Charges' }).getByText('10 / 10').waitFor();
    // « Équipement » porte les mêmes commandes de charges ; l'écriture refusée (valeur inventée : la porte répond 404) les retire,
    // avec les jets par les noms et les cases : tout se lit en texte.
    await page.getByRole('tab', { name: 'Équipement' }).click();
    await page.getByRole('list', { name: 'Équipement' }).getByText('10 / 10').waitFor();
    await page.route(/\/jeu$/, (r: Any) => r.fulfill({ status: 404, json: { statusCode: 404, error: 'Not Found', message: 'Route not found' } }));
    await page.getByRole('button', { name: /^Utiliser une charge/ }).click();
    await page.getByText('Vous ne pouvez pas modifier ce personnage.').waitFor();
    await page.getByRole('list', { name: 'Équipement' }).getByText('10 sur 10 charges').waitFor();
    assert.equal(await page.getByRole('button', { name: /charge|^Recharger/i }).count(), 0);
    await page.getByRole('tab', { name: 'Fiche' }).click();
    await page.getByRole('list', { name: 'Charges' }).getByText('10 sur 10').waitFor();
    assert.equal(await page.getByRole('button', { name: /^Sauvegarde :|^Jet d'initiative$|charge|point de vie/i }).count(), 0);
    assert.equal(await page.locator('button.nom-jet').count(), 0, 'aucun nom ne lance');
    await ctx.close();
  });
  it('Léa change quatre fois les PV de suite : le journal dit en mots chacune des quatre lignes (Points de vie changés, avant → après), aucune ne reste « Jeu »', async () => {
    const { page, ctx } = await ouvre('Léa');
    await page.goto(`${base()}/${marta}`);
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    for (const v of ['7', '6', '5', '4', '3']) {
      await pv.fill(v);
      await Promise.all([page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.status() === 200), pv.press('Enter')]);
    }
    await page.reload();
    await page.getByRole('tab', { name: 'Journal' }).click();
    await page.getByText('Points de vie changés').first().waitFor();
    const t = await texte(page);
    for (const [avant, apres] of [['7', '6'], ['6', '5'], ['5', '4'], ['4', '3']]) assert.match(t, new RegExp(`Valeur précédente\\s+Points de vie : ${avant}\\s+Valeur actuelle\\s+Points de vie : ${apres}`), `${avant} → ${apres}`);
    assert.equal(await page.getByText('Points de vie changés').count() >= 4, true, 'quatre lignes dites en mots');
    assert.equal(await page.getByText('Jeu', { exact: true }).count(), 0, 'aucune ligne ne reste « Jeu »');
    await ctx.close();
  });
});
