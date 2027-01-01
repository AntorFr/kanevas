import assert from 'node:assert/strict';
import { test } from 'node:test';

// Review of kanevas-personnages-monter-ecran (B-177, AD-personnages-2): what the view says the level's gestures would answer
// (`gestes_niveau`) is what POST …/actions answers. Expected values written by hand.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

test('gestes_niveau : dit ce que la route répond, sain, entrée absente et niveau 20', async () => {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const one = (sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
  const E = one('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const marta = one("SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const B = `/api/univers/${E}/outils/swn/personnages/${marta}`;
  const cookie = { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: one("SELECT id FROM comptes WHERE username = 'lea'").id, groups: [] }))}` };
  const base = JSON.parse(one('SELECT histoire FROM swn_personnages WHERE id = ?', marta).histoire);
  const poser = (niveaux: unknown[], xp: number) =>
    app.db.prepare('UPDATE swn_personnages SET histoire = ?, xp = ? WHERE id = ?').run(JSON.stringify({ ...base, niveaux }), xp, marta);
  const vue = async () => (await app.inject({ method: 'GET', url: B, headers: cookie })).json() as any;
  const agir = async (action: unknown) => {
    const version = one('SELECT version FROM swn_personnages WHERE id = ?', marta).version;
    const r = await app.inject({ method: 'POST', url: `${B}/actions`, headers: cookie, payload: { action, version } as any });
    return [r.statusCode, r.statusCode === 200 ? null : (r.json() as any).message];
  };
  const des = { geste: 'poser_des_pv', niveau: 2, des: [3, 4] };

  // No level in progress: passing is possible (the experience is the screen's to read), no die is refused.
  poser([], 0);
  assert.deepEqual((await vue()).gestes_niveau, { passer: true, refus_pv: null });

  poser([{ niveau: 2 }], 100);
  assert.deepEqual((await vue()).gestes_niveau, { passer: true, refus_pv: null });
  assert.deepEqual(await agir(des), [200, null]);

  const absente = 'compétence inconnue « disparue » : absente du catalogue';
  poser([{ niveau: 2, achats: [{ type: 'competence', id: 'disparue' }] }], 100);
  const v = await vue();
  assert.equal(v.problemes, null);
  assert.deepEqual(v.gestes_niveau, { passer: false, refus_pv: absente });
  assert.deepEqual(await agir(des), [400, absente]);
  assert.deepEqual(await agir({ geste: 'poser_pv', niveau: 2, pv: 12 }), [400, absente]);
  assert.deepEqual(await agir({ geste: 'passer_niveau' }), [400, absente]);

  poser(Array.from({ length: 19 }, (_, i) => ({ niveau: i + 2 })), 1000000);
  assert.equal((await vue()).gestes_niveau.passer, false);
});
