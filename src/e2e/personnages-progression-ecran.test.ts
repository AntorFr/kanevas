// ecrans: outil, parametres
// Browser test of kanevas-personnages-progression, written from docs/systemes/outils/personnages-progression.md « The sheet without a
// progression (E-45) »: the cause and the way out by role, the import through E-20 then « Réessayer », a progression withdrawn while the
// sheet is open. The refusals themselves are proved at their door in src/services/swn/catalogue-progression.test.ts; here only what is seen.
// Seed « Éneria d'essai »: Marta Venn (Léa), 7 hit points at most; Mira GM. The progression is taken away and put back in the base directly.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const FICHIER = 'src/outils/swn/exemples/catalogue-essai-personnages.json';
const TITRE = 'Impossible de calculer ce personnage.';
const CAUSE = "La progression n'est pas au catalogue.";

describe('E-45 sans progression au catalogue', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let db: Any;
  let univers = 0;
  let marta = 0;
  let gardees: Any[] = [];
  const page45 = () => `/univers/${univers}/outils/swn/personnages/${marta}`;
  const retirer = () => db.prepare('DELETE FROM swn_catalogue_progression').run();
  const remettre = () => {
    retirer();
    for (const l of gardees) db.prepare(`INSERT INTO swn_catalogue_progression (${Object.keys(l).join(', ')}) VALUES (${Object.keys(l).map((c) => `@${c}`).join(', ')})`).run(l);
  };
  const ligne = () => db.prepare('SELECT * FROM swn_personnages WHERE id = ?').get(marta) as Any;
  async function ouvrir(nom: string) {
    const c = await connecte(browser, srv.base, nom);
    await c.page.setViewportSize({ width: 834, height: 1100 });
    await c.page.goto(page45());
    return c;
  }
  const pv = (page: Any) => page.getByRole('textbox', { name: 'Points de vie' });

  before(async () => {
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-progression-ecran-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    db = new Database(dbPath);
    univers = (db.prepare("SELECT id FROM univers WHERE nom = 'Éneria d''essai'").get() as Any).id;
    marta = (db.prepare("SELECT id FROM swn_personnages WHERE univers_id = ? AND json_extract(histoire, '$.identite.nom') = 'Marta Venn'").get(univers) as Any).id;
    gardees = db.prepare('SELECT * FROM swn_catalogue_progression').all();
  }, { timeout: 120000 });
  beforeEach(remettre);
  after(async () => { db?.close(); await browser?.close(); srv?.stop(); });

  it('Léa lit le titre, la cause et « Réessayer », sans onglet ni lien ; une fois la progression revenue, « Réessayer » montre la fiche', async () => {
    retirer();
    const { page, ctx } = await ouvrir('Léa');
    await page.getByText(TITRE).waitFor();
    await page.getByText(CAUSE).waitFor();
    assert.equal(await page.getByRole('tab').count(), 0);
    assert.equal(await page.getByRole('link', { name: 'Outils', exact: true }).count(), 0);
    assert.equal(await page.getByText(/Importez-la/).count(), 0);
    remettre();
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await pv(page).waitFor();
    assert.equal(await pv(page).inputValue(), '7');
    await ctx.close();
  });

  it('Mira a « Importez-la (Outils). » : le lien mène aux outils, elle importe le catalogue, « Voir les éléments » a l’onglet « Progression », et la fiche se lit', async () => {
    retirer();
    const { page, ctx } = await ouvrir('Mira');
    await page.getByText(/La progression n'est pas au catalogue\.\s*Importez-la \(Outils\)\./).waitFor();
    await page.locator('main').getByRole('link', { name: 'Outils', exact: true }).click();
    await page.waitForURL(/\/parametres\?onglet=outils/);
    const carte = page.getByRole('region', { name: 'Personnages', exact: true });
    await carte.getByRole('button', { name: 'Importer un catalogue…' }).click();
    const boite = page.getByRole('dialog');
    await page.locator('input[type=file]').setInputFiles(FICHIER);
    await boite.getByText(/^1 ajouté, 0 modifié/).waitFor();
    await boite.getByRole('button', { name: /^Appliquer/ }).click();
    await boite.getByText(/Catalogue appliqué/).waitFor();
    await boite.getByRole('button', { name: 'Fermer' }).first().click();
    await carte.getByRole('button', { name: 'Voir les éléments' }).click();
    await page.getByRole('tab', { name: 'Progression · 1', exact: true }).click();
    await page.getByText("Progression d'essai").waitFor();
    await page.getByText('niveaux 1 à 10 · talents aux niveaux 2, 4, 6 et 9').waitFor();
    await page.goto(page45());
    await pv(page).waitFor();
    await ctx.close();
  });

  it('Mira en mode joueur ne voit pas le lien', async () => {
    retirer();
    db.prepare("UPDATE swn_personnages SET compte_id = (SELECT id FROM comptes WHERE username = 'mira') WHERE id = ?").run(marta);
    try {
      const { page, ctx } = await ouvrir('Mira');
      await page.getByText(/Importez-la/).waitFor();
      await page.getByRole('radio', { name: /Joueur$/ }).click();
      await page.getByText(/Importez-la/).waitFor({ state: 'detached' });
      await page.getByText(CAUSE).waitFor();
      assert.equal(await page.getByText(/Importez-la/).count(), 0);
      await ctx.close();
    } finally {
      db.prepare("UPDATE swn_personnages SET compte_id = (SELECT id FROM comptes WHERE username = 'lea') WHERE id = ?").run(marta);
    }
  });

  it('retirée pendant que la fiche est ouverte : Léa retire un point de vie, la page dit la cause et rien n’est écrit', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await pv(page).waitFor();
    const avant = ligne();
    retirer();
    await page.getByRole('button', { name: 'Retirer un point de vie' }).click();
    await page.getByText(CAUSE).waitFor();
    assert.equal(await page.getByText(/Connexion perdue/).count(), 0);
    assert.deepEqual(ligne(), avant);
    // The same while a level is about to be passed: the action is refused and the page reads the view again.
    remettre();
    db.prepare('UPDATE swn_personnages SET libre = 1 WHERE id = ?').run(marta);
    try {
      await page.reload();
      const passer = page.getByRole('button', { name: 'Passer au niveau 2', exact: true });
      await passer.waitFor();
      const posee = ligne();
      retirer();
      await passer.click();
      await page.getByText(TITRE).waitFor();
      await page.getByText(CAUSE).waitFor();
      assert.equal(await passer.count(), 0);
      assert.deepEqual(ligne(), posee);
      if (process.env.CAPTURES_PROGRESSION) {
        await page.screenshot({ path: join(process.env.CAPTURES_PROGRESSION, 'niveau-sans-progression-clair.png'), fullPage: true });
        await page.emulateMedia({ colorScheme: 'dark' });
        await page.screenshot({ path: join(process.env.CAPTURES_PROGRESSION, 'niveau-sans-progression-sombre.png'), fullPage: true });
      }
    } finally {
      db.prepare('UPDATE swn_personnages SET libre = 0 WHERE id = ?').run(marta);
    }
    await ctx.close();
  });

  it('retirée pendant que Mira donne de l’XP : la boîte se ferme, la page dit la cause, l’expérience ne bouge pas', async () => {
    const { page, ctx } = await ouvrir('Mira');
    await pv(page).waitFor();
    const avant = ligne();
    await page.getByRole('button', { name: 'Menu du MJ' }).click();
    await page.getByRole('menuitem', { name: /Donner de l’XP/ }).click();
    const boite = page.getByRole('dialog');
    await boite.getByLabel('Expérience').fill('3');
    retirer();
    await boite.getByRole('button', { name: 'Donner' }).click();
    await page.getByText(CAUSE).waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.equal(await page.getByText("Impossible d'enregistrer.").count(), 0);
    assert.deepEqual(ligne(), avant);
    await ctx.close();
  });

  it('une grenade paralysante, sans dégâts en dés, se lance sans erreur ; un fumigène, sans attaque non plus, n’est pas un bouton', async () => {
    const poser = db.prepare(`INSERT INTO swn_catalogue_equipement (proprietaire, univers_id, cle, nom, donnees, version_catalogue) VALUES ('univers', ?, ?, ?, ?, 'essai')`);
    poser.run(univers, 'paralysante-d-essai', 'Grenade paralysante', JSON.stringify({ categorie: 'arme_distance', attribut: 'DEX', competence: 'visee', enc: 1 }));
    poser.run(univers, 'fumigene-d-essai', 'Fumigène', JSON.stringify({ categorie: 'arme_lourde', sans_jet: true, enc: 1 }));
    const histoire = JSON.parse(ligne().histoire);
    histoire.equipement = [...(histoire.equipement ?? []), { ligne: 90, id: 'paralysante-d-essai' }, { ligne: 91, id: 'fumigene-d-essai' }];
    db.prepare('UPDATE swn_personnages SET histoire = ? WHERE id = ?').run(JSON.stringify(histoire), marta);
    const { page, ctx } = await ouvrir('Léa');
    const erreurs: string[] = [];
    page.on('pageerror', (e: Error) => erreurs.push(e.message));
    await page.getByRole('button', { name: 'Grenade paralysante', exact: true }).click();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).click();
    const panneau = page.getByRole('region', { name: 'Derniers jets' });
    await panneau.getByText('Grenade paralysante').first().waitFor();
    assert.equal(await panneau.getByText(/dégâts/i).count(), 0);
    await page.getByText('Fumigène').first().waitFor();
    assert.equal(await page.getByRole('button', { name: 'Fumigène', exact: true }).count(), 0);
    assert.deepEqual(erreurs, []);
    await ctx.close();
  });

  it('sur un autre personnage, ouvert avant le retrait avec l’expérience du niveau suivant : « Passer au niveau 4 » montre la cause et rien n’est écrit', async () => {
    // Orlan Pike, level 3, no player, out of free edit: 9 is the next level's experience in the trial's table, posed here and never in the seed.
    const orlan = (db.prepare("SELECT id FROM swn_personnages WHERE univers_id = ? AND json_extract(histoire, '$.identite.nom') = 'Orlan Pike'").get(univers) as Any).id;
    const lue = () => db.prepare('SELECT * FROM swn_personnages WHERE id = ?').get(orlan) as Any;
    db.prepare('UPDATE swn_personnages SET xp = 9 WHERE id = ?').run(orlan);
    const { page, ctx } = await connecte(browser, srv.base, 'Mira');
    await page.goto(`/univers/${univers}/outils/swn/personnages/${orlan}`);
    const passer = page.getByRole('button', { name: 'Passer au niveau 4', exact: true });
    await passer.waitFor();
    const avant = lue();
    assert.equal(avant.libre, 0);
    retirer();
    await passer.click();
    await page.getByText(CAUSE).waitFor();
    await page.getByRole('heading', { name: TITRE }).waitFor();
    assert.equal(await passer.count(), 0);
    assert.equal(await page.getByText(/Connexion perdue/).count(), 0);
    assert.deepEqual(lue(), avant);
    await ctx.close();
  });

  it('une lecture en échec du serveur garde le texte d’aujourd’hui, sans cause ni lien', async () => {
    const { page, ctx } = await connecte(browser, srv.base, 'Mira');
    await page.route(`**/outils/swn/personnages/${marta}`, (route: Any) =>
      route.request().resourceType() === 'document' ? route.continue() : route.fulfill({ status: 500, contentType: 'application/json', body: '{"erreur":"panne"}' }));
    await page.goto(page45());
    await page.getByRole('button', { name: 'Réessayer' }).waitFor();
    await page.getByRole('heading', { name: TITRE }).waitFor();
    assert.equal(await page.getByText(CAUSE).count(), 0);
    assert.equal(await page.getByText(/Importez-la/).count(), 0);
    await ctx.close();
  });

  it('retirée pendant que la fiche est ouverte : Mira bascule « Modification libre », la page dit la cause et rien n’est écrit', async () => {
    const { page, ctx } = await ouvrir('Mira');
    await pv(page).waitFor();
    const avant = ligne();
    await page.getByRole('button', { name: 'Menu du MJ' }).click();
    retirer();
    await page.getByRole('menuitemcheckbox', { name: /Modification libre/ }).click();
    await page.getByText(CAUSE).waitFor();
    await page.getByRole('heading', { name: TITRE }).waitFor();
    assert.equal(await page.getByRole('menu').count(), 0);
    assert.deepEqual(ligne(), avant);
    await ctx.close();
  });

  it('retirée pendant que Léa modifie l’identité : « Enregistrer » ferme la boîte, la page dit la cause et le nom reste', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await pv(page).waitFor();
    const avant = ligne();
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Modifier l’identité/ }).click();
    const boite = page.getByRole('dialog');
    await boite.getByLabel('Nom', { exact: true }).fill('Marta Autre');
    retirer();
    await boite.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByText(CAUSE).waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.equal(await page.getByText("Impossible d'enregistrer.").count(), 0);
    assert.equal(await page.getByText('Impossible d’enregistrer.').count(), 0);
    assert.deepEqual(ligne(), avant);
    await ctx.close();
  });

  it('retirée pendant que Léa choisit un portrait sur son appareil : la boîte se ferme, la page dit la cause et rien n’est écrit', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await pv(page).waitFor();
    const avant = ligne();
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Modifier l’identité/ }).click();
    const boite = page.getByRole('dialog');
    await boite.getByLabel('Nom', { exact: true }).waitFor();
    retirer();
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    await boite.locator('input[type=file]').setInputFiles({ name: 'portrait.png', mimeType: 'image/png', buffer: png });
    await page.getByText(CAUSE).waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.deepEqual(ligne(), avant);
    await ctx.close();
  });

  it('un geste accepté sans calcul répond une vue sans fiche : « Qui joue ce personnage ? » enregistré montre la cause', async () => {
    const { page, ctx } = await ouvrir('Mira');
    await pv(page).waitFor();
    await page.getByRole('button', { name: 'Menu du MJ' }).click();
    await page.getByRole('menuitem', { name: /Qui joue ce personnage/ }).click();
    const boite = page.getByRole('dialog');
    await boite.getByText('MJ de l’univers').first().waitFor();
    retirer();
    await boite.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByText(CAUSE).waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.equal(await page.getByRole('tab').count(), 0);
    await ctx.close();
  });

  it('sans progression dès la lecture, le fil d’Ariane nomme le personnage, encore après « Réessayer » et une fois la fiche revenue', async () => {
    retirer();
    const { page, ctx } = await ouvrir('Léa');
    await page.getByText(CAUSE).waitFor();
    const courant = page.getByRole('navigation', { name: 'Fil d’Ariane' }).locator('[aria-current="page"]');
    await courant.filter({ hasText: /^Marta Venn$/ }).waitFor();
    const relue = page.waitForResponse((r: Any) => r.url().endsWith(`/outils/swn/personnages/${marta}`) && r.request().resourceType() !== 'document');
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await relue;
    await page.getByText(CAUSE).waitFor();
    await courant.filter({ hasText: /^Marta Venn$/ }).waitFor();
    remettre();
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await pv(page).waitFor();
    await courant.filter({ hasText: /^Marta Venn$/ }).waitFor();
    await ctx.close();
  });

  it('après un geste refusé faute de progression, le fil d’Ariane nomme toujours le personnage', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await pv(page).waitFor();
    retirer();
    await page.getByRole('button', { name: 'Retirer un point de vie' }).click();
    await page.getByText(CAUSE).waitFor();
    await page.getByRole('navigation', { name: 'Fil d’Ariane' }).locator('[aria-current="page"]').filter({ hasText: /^Marta Venn$/ }).waitFor();
    await ctx.close();
  });

  it('Mira lit aussi le nom au fil d’Ariane : Marta Venn, puis Orlan Pike, sans joueur, sur sa fiche, et plus le premier', async () => {
    const orlan = (db.prepare("SELECT id FROM swn_personnages WHERE univers_id = ? AND json_extract(histoire, '$.identite.nom') = 'Orlan Pike'").get(univers) as Any).id;
    retirer();
    const { page, ctx } = await connecte(browser, srv.base, 'Mira');
    const fil = page.getByRole('navigation', { name: 'Fil d’Ariane' });
    for (const [id, nom] of [[marta, 'Marta Venn'], [orlan, 'Orlan Pike']]) {
      await page.goto(`/univers/${univers}/outils/swn/personnages/${id}`);
      await page.getByText(CAUSE).waitFor();
      await fil.locator('[aria-current="page"]').filter({ hasText: new RegExp(`^${nom}$`) }).waitFor({ timeout: 10000 });
    }
    assert.equal(await fil.getByText('Marta Venn').count(), 0);
    await ctx.close();
  });
});
