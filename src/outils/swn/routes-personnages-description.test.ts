import assert from 'node:assert/strict';
import { test } from 'node:test';

// Revue de kanevas-personnages-socle-ecran : l'écran générique de l'outil lit `GET …/personnages/description` ; `:pid` ne prend
// que des chiffres, donc ce chemin n'est pas un personnage (il répondait 404). Un id non numérique reste un 404 sans corps révélateur.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { buildApp } = await import('../../app.js');
const { semerBouchon } = await import('../../bouchon/depart.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');

test('description : lisible par le joueur lié et le MJ ; un segment non numérique n\'est pas un personnage', async () => {
  const app = await buildApp();
  assert.equal(semerBouchon(app.db), true);
  const cid = (u: string) => (app.db.prepare('SELECT id FROM comptes WHERE username = ?').get(u) as any).id as number;
  const h = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const E = (app.db.prepare('SELECT id FROM univers WHERE nom = ?').get("Éneria d'essai") as any).id as number;
  const B = `/api/univers/${E}/outils/swn/personnages`;
  for (const u of ['lea', 'antor']) {
    const r = await app.inject({ method: 'GET', url: `${B}/description`, headers: h(u) });
    assert.equal(r.statusCode, 200, u);
    assert.match(r.body, /personnages/, u);
  }
  const abc = await app.inject({ method: 'GET', url: `${B}/abc`, headers: h('antor') });
  const inconnu = await app.inject({ method: 'GET', url: `${B}/999999`, headers: h('antor') });
  assert.equal(abc.statusCode, 404);
  assert.equal(abc.body, inconnu.body);
  const sansSession = await app.inject({ method: 'GET', url: `${B}/description` });
  assert.notEqual(sansSession.statusCode, 200);
  await app.close();
});
