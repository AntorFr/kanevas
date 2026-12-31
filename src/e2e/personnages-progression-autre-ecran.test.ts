// ecrans: outil
// The two states of E-45 « The sheet without a progression » (docs/systemes/outils/personnages-progression.md) that
// personnages-progression-ecran.test.ts does not show: a level passed on another character, opened before the withdrawal with
// the experience of the next level and out of free edit; a read that fails for another reason, which keeps its own text.
// Seed « Éneria d'essai »: Orlan Pike, level 3, no player, Mira GM.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const TITRE = 'Impossible de calculer ce personnage.';
const CAUSE = "La progression n'est pas au catalogue.";

describe('E-45 sans progression : un autre personnage, et une lecture en échec', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let db: Any;
  let univers = 0;
  let orlan = 0;
  const adresse = () => `/univers/${univers}/outils/swn/personnages/${orlan}`;
  const ligne = () => db.prepare('SELECT * FROM swn_personnages WHERE id = ?').get(orlan) as Any;

  before(async () => {
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-progression-autre-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    db = new Database(dbPath);
    univers = (db.prepare("SELECT id FROM univers WHERE nom = 'Éneria d''essai'").get() as Any).id;
    orlan = (db.prepare("SELECT id FROM swn_personnages WHERE univers_id = ? AND json_extract(histoire, '$.identite.nom') = 'Orlan Pike'").get(univers) as Any).id;
  }, { timeout: 120000 });
  after(async () => { db?.close(); await browser?.close(); srv?.stop(); });

  it('une lecture en échec du serveur garde le texte d’aujourd’hui, sans cause ni lien', async () => {
    const { page, ctx } = await connecte(browser, srv.base, 'Mira');
    await page.route(`**/outils/swn/personnages/${orlan}`, (route: Any) =>
      route.request().resourceType() === 'document' ? route.continue() : route.fulfill({ status: 500, contentType: 'application/json', body: '{"erreur":"panne"}' }));
    await page.goto(adresse());
    await page.getByRole('button', { name: 'Réessayer' }).waitFor();
    await page.getByRole('heading', { name: TITRE }).waitFor();
    assert.equal(await page.getByText(CAUSE).count(), 0);
    assert.equal(await page.getByText(/Importez-la/).count(), 0);
    await ctx.close();
  });

  it('progression retirée fiche ouverte : « Passer au niveau 4 » montre la cause et rien n’est écrit', async () => {
    // The experience of the next level, 9 in the trial's table, posed here and never in the seed.
    db.prepare('UPDATE swn_personnages SET xp = 9 WHERE id = ?').run(orlan);
    const { page, ctx } = await connecte(browser, srv.base, 'Mira');
    await page.goto(adresse());
    const passer = page.getByRole('button', { name: 'Passer au niveau 4', exact: true });
    await passer.waitFor();
    const avant = ligne();
    assert.equal(avant.libre, 0);
    db.prepare('DELETE FROM swn_catalogue_progression').run();
    await passer.click();
    await page.getByText(CAUSE).waitFor();
    await page.getByRole('heading', { name: TITRE }).waitFor();
    assert.equal(await passer.count(), 0);
    assert.equal(await page.getByText(/Connexion perdue/).count(), 0);
    assert.deepEqual(ligne(), avant);
    await ctx.close();
  });
});
