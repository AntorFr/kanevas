// ecrans: outil
// Verification of kanevas-personnages-progression (E-45, « The sheet without a progression »): the breadcrumb names the character
// for the GM too, on a character with no player as on a linked one, and never the one read before.
// Seed « Éneria d'essai »: Marta Venn (Léa), Orlan Pike (no player); Mira GM. The progression is taken away in the base directly.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

describe('E-45 sans progression : le fil d’Ariane', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let db: Any;

  before(async () => {
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-progression-fil-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    db = new Database(dbPath);
  }, { timeout: 120000 });
  after(async () => { db?.close(); await browser?.close(); srv?.stop(); });

  it('Mira lit le nom de Marta Venn dans le fil, puis celui d’Orlan Pike sur sa fiche', async () => {
    const univers = (db.prepare("SELECT id FROM univers WHERE nom = 'Éneria d''essai'").get() as Any).id;
    const id = (nom: string) => (db.prepare("SELECT id FROM swn_personnages WHERE univers_id = ? AND json_extract(histoire, '$.identite.nom') = ?").get(univers, nom) as Any).id;
    db.prepare('DELETE FROM swn_catalogue_progression').run();
    const { page, ctx } = await connecte(browser, srv.base, 'Mira');
    const fil = page.getByRole('navigation', { name: 'Fil d’Ariane' });
    for (const nom of ['Marta Venn', 'Orlan Pike']) {
      await page.goto(`/univers/${univers}/outils/swn/personnages/${id(nom)}`);
      await page.getByText("La progression n'est pas au catalogue.").waitFor();
      await fil.locator('[aria-current="page"]').filter({ hasText: new RegExp(`^${nom}$`) }).waitFor({ timeout: 10000 });
    }
    assert.equal(await fil.getByText('Marta Venn').count(), 0);
    await ctx.close();
  });
});
