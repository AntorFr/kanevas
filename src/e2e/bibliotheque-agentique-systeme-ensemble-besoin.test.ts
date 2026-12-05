// ecrans: administration, bibliotheque-agentique
// Ensemble screen test of kanevas-agentique-systeme (E-39 chip of the game system, B-142, B-148), written from the fiche,
// docs/ecrans.md (E-39, « System chip ») and docs/parcours.md (P-37 step 8) only.
// What the route does is proved in src/routes/agentique-systeme-ensemble-besoin.test.ts; here: what the administrator sees.
// Real server in stub mode + real Chromium; the world (universes, system, skill) is built through the routes.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { after, before, describe, test } from 'node:test';

import { type Any, connecte, launch, skipBrowser, startServer, texte, type Server } from './harnais.test.js';

let srv: Server;
let browser: Any;
let dbFichier = '';
const SHOTS = process.env.E2E_SHOTS ?? join(tmpdir(), 'kanevas-e2e-shots');
const LISTE = '/api/instance/agentique/elements';

before(async () => {
  if (skipBrowser) return;
  mkdirSync(SHOTS, { recursive: true });
  dbFichier = join(mkdtempSync(join(tmpdir(), 'kanevas-chip-')), 'kanevas.db');
  srv = await startServer({ DB_PATH: dbFichier });
  browser = await launch();
  await connecte(browser, srv.base, 'Admin'); // the accounts exist once they have signed in
  await connecte(browser, srv.base, 'Léa');
});
after(async () => {
  await browser?.close();
  srv?.stop();
});

describe('E-39 bibliothèque agentique : le chip du système', { skip: skipBrowser }, () => {
  test('E-39 : un skill importé dans un système montre « <système> — 2 univers » et son audience, « MJ uniquement » après réimport ; la ligne du système supprimée, plus de chip et l’élément reste', async () => {
    const antor = (await connecte(browser, srv.base, 'antor')).page;
    const { page } = await connecte(browser, srv.base, 'admin');
    const json = async (p: Any, url: string, method: string, data?: unknown) => {
      const r = await p.request.fetch(`${srv.base}${url}`, { method, data });
      assert.ok(r.status() < 300, `${method} ${url} : ${r.status()} ${await r.text()}`);
      return r.status() === 204 ? null : r.json();
    };
    // World: two universes of Antor, one system « Stars Without Number » created on the first and attached to the second.
    const u1 = (await json(antor, '/api/univers', 'POST', { nom: 'Lame d’Ébène' })).id;
    const u2 = (await json(antor, '/api/univers', 'POST', { nom: 'Brume' })).id;
    const sid = (await json(antor, `/api/univers/${u1}/systeme-nouveau`, 'POST', { nom: 'Stars Without Number' })).id;
    await json(antor, `/api/univers/${u2}/systeme`, 'PUT', { systemeId: sid });
    const eid = (await json(page, LISTE, 'POST', { sorte: 'skill', nom: 'Préparation de séance', description: 'Décrit.', contenu: 'Corps.' })).id;
    const ouvrir = async () => {
      const rep = page.waitForResponse((x: Any) => x.url().endsWith(LISTE) && x.request().method() === 'GET');
      await page.goto('/administration/bibliotheque');
      await rep;
      await page.getByText('Instruction de base', { exact: true }).first().waitFor();
    };
    const ligne = () => page.getByRole('row', { name: /Préparation de séance/ }).first();

    // Before any import: « Nulle part ».
    await ouvrir();
    assert.match(await ligne().innerText(), /Nulle part/);

    // Nominal : « pour tous ».
    await json(page, `${LISTE}/${eid}/imports/systemes/${sid}`, 'PUT', { visibilite: 'tous' });
    await ouvrir();
    let t = await ligne().innerText();
    assert.match(t, /Stars Without Number\s*—\s*2 univers/);
    assert.match(t, /pour tous/);
    assert.doesNotMatch(t, /Nulle part/);
    await page.screenshot({ path: join(SHOTS, 'e39-chip-systeme-tous.png') });

    // The same call again changes the audience : « MJ uniquement », the count follows an attachment.
    await json(page, `${LISTE}/${eid}/imports/systemes/${sid}`, 'PUT', { visibilite: 'mj' });
    const u3 = (await json(antor, '/api/univers', 'POST', { nom: 'Sans système' })).id;
    await json(antor, `/api/univers/${u3}/systeme`, 'PUT', { systemeId: sid });
    await ouvrir();
    t = await ligne().innerText();
    assert.match(t, /Stars Without Number\s*—\s*3 univers/);
    assert.match(t, /MJ uniquement/);
    assert.doesNotMatch(t, /pour tous/);
    for (const interdit of ['Ajouter', 'Importer', 'Retirer', 'Supprimer']) {
      assert.equal(await page.getByRole('button', { name: new RegExp(`^${interdit}`) }).count(), 0, `aucun bouton « ${interdit} »`);
    }
    await page.screenshot({ path: join(SHOTS, 'e39-chip-systeme-mj.png') });

    // The system's row deleted (no gesture does it: universes detached, then the row, as the README says).
    for (const u of [u1, u2, u3]) await json(antor, `/api/univers/${u}/systeme`, 'PUT', { systemeId: null });
    const db = new Database(dbFichier);
    try {
      db.pragma('foreign_keys = ON');
      for (const tb of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]) {
        if (tb.name === 'elements_agentiques_imports') continue;
        for (const fk of db.prepare(`PRAGMA foreign_key_list("${tb.name}")`).all() as Any[]) {
          if (fk.table !== 'systemes_jeu' || fk.on_delete === 'CASCADE') continue;
          db.prepare(tb.name === 'univers' ? `UPDATE univers SET "${fk.from}" = NULL WHERE "${fk.from}" = ?` : `DELETE FROM "${tb.name}" WHERE "${fk.from}" = ?`).run(sid);
        }
      }
      db.prepare('DELETE FROM systemes_jeu WHERE id = ?').run(sid);
    } finally {
      db.close();
    }
    await ouvrir();
    t = await ligne().innerText();
    assert.match(t, /Nulle part/);
    assert.doesNotMatch(t, /Stars Without Number|univers/);
    await page.screenshot({ path: join(SHOTS, 'e39-chip-systeme-supprime.png') });
  });
});
