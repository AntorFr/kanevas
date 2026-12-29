import assert from 'node:assert/strict';
import { test } from 'node:test';

// Review of kanevas-personnages-monter-ecran: the words of « Journal » need, on each level line, its level or its element
// (`detail` of GET …/personnages/:pid/journal), gestures of other kinds in between included. Expected values written by hand.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

test('journal : chaque ligne de niveau dit son niveau ou son élément, plus rien passé 30 jours', async () => {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const one = (sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
  const E = one('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const marta = one("SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const B = `/api/univers/${E}/outils/swn/personnages/${marta}`;
  const cookie = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: one('SELECT id FROM comptes WHERE username = ?', u).id, groups: [] }))}` });
  const version = () => one('SELECT version FROM swn_personnages WHERE id = ?', marta).version as number;
  const donner = async (xp: number) => assert.equal((await app.inject({ method: 'POST', url: `${B}/xp`, headers: cookie('mira'), payload: { ajout: xp, version: version() } })).statusCode, 200);
  const agir = async (u: string, action: unknown) => {
    const r = await app.inject({ method: 'POST', url: `${B}/actions`, headers: cookie(u), payload: { action, version: version() } as any });
    assert.equal(r.statusCode, 200, `${JSON.stringify(action)} : ${r.body}`);
  };
  const conduite = { type: 'competence', id: 'conduite' };

  await donner(1);
  await agir('lea', { geste: 'passer_niveau' });
  await agir('lea', { geste: 'acheter', ...conduite });
  await donner(1);
  await agir('lea', { geste: 'annuler_achat', ...conduite });
  await agir('lea', { geste: 'choisir_talent', id: 'sportif', competence_bonus: 'conduite' });
  await agir('lea', { geste: 'poser_des_pv', niveau: 2, des: [3, 4] });
  await agir('mira', { geste: 'relancer', jet: { type: 'pv_niveau', niveau: 2 }, des: [5, 5] });
  await agir('lea', { geste: 'poser_pv', niveau: 2, pv: 12 });
  await agir('lea', { geste: 'annuler_niveau' });

  const lire = async () => ((await app.inject({ method: 'GET', url: `${B}/journal`, headers: cookie('lea') })).json() as any).lignes as any[];
  const vues = (await lire()).reverse().filter((l) => l.geste !== 'xp' && l.geste !== 'creer' && l.geste !== 'import').map((l) => [l.geste, l.detail ?? null]);
  assert.deepEqual(vues.map(([g]) => g), ['passer_niveau', 'acheter', 'annuler_achat', 'choisir_talent', 'poser_des_pv', 'relancer', 'poser_pv', 'annuler_niveau']);
  assert.deepEqual(vues[0]![1], { niveau: 2 });
  assert.match(vues[1]![1].nom, /^Conduite-\d$/);
  assert.equal(vues[2]![1].nom, vues[1]![1].nom);
  assert.deepEqual(vues[3]![1], { nom: 'Sportif' });
  for (const i of [4, 5, 6, 7]) assert.deepEqual(vues[i]![1], { niveau: 2 }, String(vues[i]![0]));

  // Aged past the 30 days: the route reads the real clock.
  app.db.prepare('UPDATE historique SET cree_le = ? WHERE personnage_id = ?').run(new Date(Date.now() - 31 * 24 * 3600 * 1000).toISOString(), marta);
  for (const l of await lire()) assert.equal(l.detail, undefined, `${l.geste} : no detail once the values are expired`);
});
