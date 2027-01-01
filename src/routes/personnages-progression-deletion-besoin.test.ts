import assert from 'node:assert/strict';
import { test } from 'node:test';

// Verification of kanevas-personnages-progression, by the routes (E-24, « The sheet without a progression »): without a
// progression a character can still be deleted, and the GM reads it in the universe's history with its name, experience and
// credits, without a level nor a sheet. Every figure is invented and written by hand.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('../outils/swn/monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../services/session.js');

/* eslint-disable @typescript-eslint/no-explicit-any */

test('deleted while no progression is loaded: the history gives name, experience and credits, no level and no sheet', async () => {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const one = (sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as any;
  const account = (u: string) => one('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const E = one('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const as = (who: string, method: 'GET' | 'DELETE', url: string) => app.inject({ method, url: `/api/univers/${E}${url}`,
    headers: { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: account(who), groups: [] }))}` } });
  const marta = one("SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  app.db.prepare('UPDATE swn_personnages SET xp = 2, credits = 44 WHERE id = ?').run(marta);
  const rows = app.db.prepare('SELECT * FROM swn_catalogue_progression').all() as any[];
  app.db.prepare('DELETE FROM swn_catalogue_progression').run();

  assert.equal((await as('lea', 'DELETE', `/outils/swn/personnages/${marta}`)).statusCode, 204);
  const line = ((await as('mira', 'GET', '/historique')).json() as any).lignes.find((l: any) => l.geste === 'supprimer');
  const read = async () => {
    const r = await as('mira', 'GET', `/historique/${line.id}`);
    assert.equal(r.statusCode, 200, r.body);
    return (r.json() as any).personnage;
  };
  assert.deepEqual(await read(), { nom: 'Marta Venn', niveau: null, xp: 2, credits: 44, fiche: null });

  // The same line once the progression is back: the level and the sheet are there again, so their absence above was its doing.
  for (const l of rows) {
    app.db.prepare(`INSERT INTO swn_catalogue_progression (${Object.keys(l).join(', ')}) VALUES (${Object.keys(l).map((c) => `@${c}`).join(', ')})`).run(l);
  }
  const back = await read();
  assert.equal(back.niveau, 1);
  assert.equal(back.fiche.niveau, 1);
});
