import assert from 'node:assert/strict';
import { test } from 'node:test';

// Review of kanevas-personnages-socle-service, at the door: the options of a character sheet never name an element the GM hid,
// except for a GM outside player mode (AD-personnages-socle-2, V-3). Orlan Pike (level 3, a level-up pending) is linked to Léa here.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { buildApp } = await import('../../app.js');
const { semerBouchon } = await import('../../bouchon/depart.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

const one = (app: any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;

async function monde() {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const cid = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const orlan = one(app, "SELECT id FROM swn_personnages WHERE cle = 'orlan-pike'").id as number;
  app.db.prepare('UPDATE swn_personnages SET compte_id = ? WHERE id = ?').run(cid('lea'), orlan);
  const get = (u: string, q = '') => app.inject({ method: 'GET', url: `/api/univers/${E}/outils/swn/personnages/${orlan}${q}`,
    headers: { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` } });
  return { app, E, get };
}
const noms = (b: any) => (b.options.competences as any[]).map((c) => c.id);

test('options : une compétence masquée par le MJ sort pour le MJ seul, hors mode joueur', async () => {
  const w = await monde();
  assert.ok(noms((await w.get('mira')).json()).includes('bagarre'), 'sans masque, présente');
  w.app.db.prepare(`UPDATE swn_catalogue_competences SET masque = 1, description = 'Secret du MJ' WHERE univers_id = ? AND cle = 'bagarre'`).run(w.E);
  const lea = await w.get('lea');
  assert.equal(lea.statusCode, 200);
  assert.ok(!noms(lea.json()).includes('bagarre'), 'joueur lié');
  assert.ok(noms(lea.json()).includes('bricolage'), 'les autres restent');
  assert.ok(!/Secret du MJ/.test(lea.body));
  // a GM linked to the character, in player mode: a player, nothing hidden
  w.app.db.prepare('UPDATE swn_personnages SET compte_id = ? WHERE cle = ?').run(one(w.app, "SELECT id FROM comptes WHERE username = 'mira'").id, 'orlan-pike');
  const modeJ = await w.get('mira', '?mode=joueur');
  assert.equal(modeJ.statusCode, 200);
  assert.ok(!noms(modeJ.json()).includes('bagarre'), 'MJ en mode joueur');
  assert.ok(!/Secret du MJ/.test(modeJ.body));
  assert.ok(noms((await w.get('mira')).json()).includes('bagarre'), 'MJ hors mode joueur');
  assert.ok((await w.get('antor')).json().options.competences.some((c: any) => c.id === 'bagarre'));
});
