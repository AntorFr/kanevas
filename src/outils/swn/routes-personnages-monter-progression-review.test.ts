import assert from 'node:assert/strict';
import { test } from 'node:test';

// Review of kanevas-personnages-monter-module, level actions without a level progression (AD-personnages-progression-3):
// refused 400 `progression_absente` after the reading, right and version checks, nothing written. Values written by hand.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

test('actions de niveau sans progression : droit et version d’abord, puis 400 progression_absente, et la vue du joueur se lit', async () => {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const one = (sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
  const E = one('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const marta = one("SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const B = `/api/univers/${E}/outils/swn/personnages/${marta}`;
  const cookie = { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: one("SELECT id FROM comptes WHERE username = 'lea'").id, groups: [] }))}` };
  const ligne = () => one('SELECT * FROM swn_personnages WHERE id = ?', marta);
  app.db.prepare('UPDATE swn_personnages SET libre = 1 WHERE id = ?').run(marta);
  app.db.prepare('DELETE FROM swn_catalogue_progression').run();
  const avant = ligne();
  const agir = async (action: unknown, version: number = avant.version) => {
    const r = await app.inject({ method: 'POST', url: `${B}/actions`, headers: cookie, payload: { action, version } as any });
    return [r.statusCode, (r.json() as any).code];
  };

  assert.deepEqual(await agir({ geste: 'passer_niveau' }), [400, 'progression_absente']);
  assert.deepEqual(await agir({ geste: 'relancer', jet: { type: 'pv_niveau', niveau: 2 }, des: [1, 1] }), [403, 'refuse']);
  assert.deepEqual(await agir({ geste: 'passer_niveau' }, avant.version + 1), [409, 'personnage_modifie']);
  assert.deepEqual(ligne(), avant);

  const vue = await app.inject({ method: 'GET', url: B, headers: cookie });
  assert.equal(vue.statusCode, 200);
  const v = vue.json() as any;
  assert.equal(v.manque, 'progression');
  assert.deepEqual(v.fiche, {});
  assert.deepEqual(v.non_apprises, []);
  assert.equal(v.problemes, null);
});
