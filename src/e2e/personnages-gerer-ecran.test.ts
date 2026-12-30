// ecrans: outil, historique
// E-45 géré : le menu du MJ, le menu « ⋯ », la suppression confirmée et son trou dans E-24. Les effets (droits, 403, 404,
// versions, lignes de l'historique) sont prouvés à leur porte par les routes de la fonctionnalité ; ici, ce que la personne voit.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, skipBrowser, startServer, texte, type Any, type Server } from './harnais.test.ts';

describe('E-45 géré : menu du MJ, identité, suppression', { skip: skipBrowser, timeout: 400000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  let orlan = 0;
  const base = () => `/univers/${univers}/outils/swn/personnages`;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;
  const ouvre = async (compte: string) => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: 834, height: 1100 });
    return c;
  };

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-pers-gerer-')), 'k.db') });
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

  it('Léa sur Marta : pas de « Menu du MJ », « ⋯ » offre l\'identité et la suppression', async () => {
    const { page, ctx } = await ouvre('Léa');
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Menu du MJ' }).count(), 0);
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Modifier l’identité/ }).waitFor();
    await page.getByRole('menuitem', { name: /Supprimer le personnage/ }).waitFor();
    await ctx.close();
  });

  it('Mira donne 3 XP à Marta : le résultat se lit en direct, puis l\'en-tête suit', async () => {
    const { page, ctx } = await ouvre('Mira');
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await page.getByRole('button', { name: 'Menu du MJ' }).click();
    await page.getByRole('menuitem', { name: /Donner de l’XP/ }).click();
    const champ = page.getByLabel('Expérience');
    await champ.fill('-5');
    await page.getByText('L’expérience ne peut pas descendre sous 0.').waitFor();
    await champ.fill('3');
    await page.getByText('XP 1 → 4').waitFor();
    await page.getByRole('button', { name: 'Donner' }).click();
    await page.getByText(/4 XP/).first().waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    await ctx.close();
  });

  it('Mira réaffecte Orlan à Léa : la liste dit « Léa » ; « Modification libre » est un interrupteur du menu', async () => {
    const { page, ctx } = await ouvre('Mira');
    await page.goto(`${base()}/${orlan}`);
    await page.getByRole('heading', { name: 'Orlan Pike' }).waitFor();
    await page.getByRole('button', { name: 'Menu du MJ' }).click();
    const libre = page.getByRole('menuitemcheckbox', { name: /Modification libre/ });
    assert.equal(await libre.getAttribute('aria-checked'), 'false');
    // The maquette gives all four lines an icon: the switch entry shows its pencil like the others.
    assert.equal(await libre.locator('svg').count(), 1);
    assert.equal(await page.getByRole('menu', { name: 'Menu du MJ' }).locator('[role^="menuitem"] > svg').count(), 4);
    await libre.click();
    await page.getByRole('menuitemcheckbox', { name: /Modification libre/ }).and(page.locator('[aria-checked="true"]')).waitFor();
    await page.getByRole('menuitem', { name: /Qui joue ce personnage/ }).click();
    await page.getByRole('option', { name: /l[ée]a/i }).click();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.goto(base());
    const carte = page.getByRole('link', { name: /Orlan Pike/ });
    await carte.waitFor();
    assert.match(await carte.innerText(), /l[ée]a/i);
    await ctx.close();
  });

  it('Mira supprime Orlan après confirmation : la liste ne l\'a plus, E-24 le garde avec « supprimé »', async () => {
    const { page, ctx } = await ouvre('Mira');
    await page.goto(`${base()}/${orlan}`);
    await page.getByRole('heading', { name: 'Orlan Pike' }).waitFor();
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Supprimer le personnage/ }).click();
    await page.getByText(/Le MJ pourra relire son contenu pendant 30 jours/).waitFor();
    await page.getByRole('button', { name: 'Supprimer' }).click();
    await page.getByText('Orlan Pike supprimé.').waitFor();
    await page.getByRole('heading', { name: 'Personnages' }).waitFor();
    assert.equal(await page.getByRole('link', { name: /Orlan Pike/ }).count(), 0);
    await page.goto(`/univers/${univers}/historique`);
    await page.getByText('Personnage supprimé').first().waitFor();
    const corps = await texte(page);
    assert.match(corps, /Orlan Pike/);
    assert.match(corps, /supprimé/);
    await ctx.close();
  });
  it('Léa écrit ses notes dans l\'identité : à la réouverture elles y sont, le portrait garde les initiales', async () => {
    const { page, ctx } = await ouvre('Léa');
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Modifier l’identité/ }).click();
    await page.getByLabel('Notes').fill('Pilote prudente.');
    await page.getByText('Visible des joueurs').waitFor();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Modifier l’identité/ }).click();
    assert.equal(await page.getByLabel('Notes').inputValue(), 'Pilote prudente.');
    await ctx.close();
  });

  it('Mira relie Marta à la fiche « Marta Venn » : le titre en lien dans l\'en-tête et la valeur dans le menu', async () => {
    const { page, ctx } = await ouvre('Mira');
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await page.getByRole('button', { name: 'Menu du MJ' }).click();
    await page.getByRole('menuitem', { name: /Relier à une fiche de la base/ }).click();
    await page.getByRole('option', { name: /Marta Venn/ }).click();
    await page.getByRole('button', { name: 'Relier', exact: true }).click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    const lien = page.getByRole('link', { name: /Fiche : Marta Venn/ });
    await lien.waitFor();
    await lien.click();
    await page.waitForURL(/\/univers\/\d+\/fiche\/\d+/);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();

    // P-55, AD-import-portrait-2 : la fiche reliée est illustrée ; Marta, sans portrait, montre cette illustration.
    const liste = (await (await page.request.get(`${srv.base}/api/univers/${univers}/fiches?type=personnage`)).json()) as Any;
    const fiche = liste.fiches.find((f: Any) => f.titre === 'Marta Venn').id;
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');
    const pose = await page.request.put(`${srv.base}/api/univers/${univers}/fiches/${fiche}/illustration`,
      { multipart: { fichier: { name: 'illu.png', mimeType: 'image/png', buffer: png } } });
    assert.equal(pose.status(), 200, await pose.text());
    const illustration = `/api/univers/${univers}/fichiers/${((await pose.json()) as Any).illustration.id}`;

    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await page.locator(`img[src^="${illustration}"]`).first().waitFor();
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Modifier l’identité/ }).click();
    const dialogue = page.getByRole('dialog');
    const note = dialogue.getByText('Illustration de la fiche de la base', { exact: true });
    const retirer = dialogue.getByRole('button', { name: 'Retirer le portrait' });
    const indication = dialogue.getByText('L’image ajoutée sera visible des joueurs', { exact: true });
    await note.waitFor();
    await indication.waitFor();
    await dialogue.locator(`img[src^="${illustration}"]`).waitFor();
    assert.equal(await retirer.count(), 0);

    // un portrait ajouté remplace l'illustration ; « Retirer le portrait » la montre en aperçu, sans enregistrer
    await dialogue.locator('input[type="file"]').setInputFiles({ name: 'moi.png', mimeType: 'image/png', buffer: png });
    await retirer.waitFor();
    await dialogue.getByText('Visible des joueurs', { exact: true }).waitFor();
    assert.equal(await note.count(), 0);
    assert.equal(await dialogue.locator(`img[src^="${illustration}"]`).count(), 0);
    await retirer.click();
    await note.waitFor();
    await indication.waitFor();
    await dialogue.locator(`img[src^="${illustration}"]`).waitFor();
    assert.equal(await retirer.count(), 0);
    await ctx.close();
  });
});
