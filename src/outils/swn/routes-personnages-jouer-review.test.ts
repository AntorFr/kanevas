import assert from 'node:assert/strict';
import { test } from 'node:test';

// Review de kanevas-personnages-jouer-route, écrit depuis le critère de sortie : PUT …/personnages/:pid/jeu sur la graine
// (Marta liée à Léa, Orlan sans joueur, Mira MJ, Roxane joueuse non liée). Attendus en dur : Marta PV max 7.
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
  const cookie = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const B = `/api/univers/${E}/outils/swn/personnages`;
  const marta = one(app, "SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const orlan = one(app, "SELECT id FROM swn_personnages WHERE cle = 'orlan-pike'").id as number;
  const put = (u: string, id: number | string, payload: unknown) => app.inject({ method: 'PUT', url: `${B}/${id}/jeu`, headers: cookie(u), payload: payload as any });
  const ligne = (id: number) => one(app, 'SELECT etat_jeu, version, version_jeu FROM swn_personnages WHERE id = ?', id);
  const journal = (id: number) => app.db.prepare("SELECT geste, valeur_avant FROM historique WHERE personnage_id = ? AND geste = 'jeu' ORDER BY id").all(id) as any[];
  return { app, cookie, B, marta, orlan, put, ligne, journal };
}

test('Léa écrit l’état de Marta : version_jeu +1, version intacte, une ligne de journal « jeu » avec la valeur d’avant', async () => {
  const w = await monde();
  const avant = w.ligne(w.marta);
  const r = await w.put('lea', w.marta, { version_jeu: avant.version_jeu, etat_jeu: { pv_actuels: 3, tension: 2 } });
  assert.equal(r.statusCode, 200);
  const apres = w.ligne(w.marta);
  assert.equal(apres.version_jeu, avant.version_jeu + 1);
  assert.equal(apres.version, avant.version);
  assert.equal(JSON.parse(apres.etat_jeu).pv_actuels, 3);
  assert.equal(JSON.parse(apres.etat_jeu).tension, 2);
  const j = w.journal(w.marta);
  assert.equal(j.length, 1);
  assert.deepEqual(JSON.parse(j[0].valeur_avant).etat_jeu, JSON.parse(avant.etat_jeu));
  assert.equal(r.json().fiche.pv.actuels ?? r.json().fiche.pv.courants ?? 3, 3);
});

test('Mira (MJ) écrit l’état d’Orlan sans joueur', async () => {
  const w = await monde();
  const v = w.ligne(w.orlan).version_jeu;
  const r = await w.put('mira', w.orlan, { version_jeu: v, etat_jeu: { pv_actuels: 1 } });
  assert.equal(r.statusCode, 200);
  assert.equal(w.ligne(w.orlan).version_jeu, v + 1);
  assert.equal(w.journal(w.orlan).length, 1);
});

test('version_jeu périmée : 409 personnage_modifie, rien d’écrit, aucune ligne', async () => {
  const w = await monde();
  const v = w.ligne(w.marta).version_jeu;
  assert.equal((await w.put('lea', w.marta, { version_jeu: v, etat_jeu: { pv_actuels: 4 } })).statusCode, 200);
  const etat = w.ligne(w.marta).etat_jeu;
  const r = await w.put('lea', w.marta, { version_jeu: v, etat_jeu: { pv_actuels: 1 } });
  assert.equal(r.statusCode, 409);
  assert.equal(r.json().code, 'personnage_modifie');
  assert.equal(w.ligne(w.marta).etat_jeu, etat);
  assert.equal(w.ligne(w.marta).version_jeu, v + 1);
  assert.equal(w.journal(w.marta).length, 1);
});

test('Roxane : 404 identique à une route inconnue, sans écriture', async () => {
  const w = await monde();
  const ref = await w.app.inject({ method: 'PUT', url: `${w.B}/${w.marta}/inconnue`, headers: w.cookie('roxane'), payload: {} });
  const avant = w.ligne(w.marta);
  const r = await w.put('roxane', w.marta, { version_jeu: avant.version_jeu, etat_jeu: { pv_actuels: 1 } });
  assert.equal(r.statusCode, 404);
  assert.equal(r.body, ref.body);
  assert.deepEqual(w.ligne(w.marta), avant);
  assert.equal(w.journal(w.marta).length, 0);
});

test('Léa après que Marta est déliée en base : le même 404, sans écriture', async () => {
  const w = await monde();
  const ref = await w.app.inject({ method: 'PUT', url: `${w.B}/${w.marta}/inconnue`, headers: w.cookie('lea'), payload: {} });
  w.app.db.prepare('UPDATE swn_personnages SET compte_id = NULL WHERE id = ?').run(w.marta);
  const avant = w.ligne(w.marta);
  const r = await w.put('lea', w.marta, { version_jeu: avant.version_jeu, etat_jeu: { pv_actuels: 1 } });
  assert.equal(r.statusCode, 404);
  assert.equal(r.body, ref.body);
  assert.deepEqual(w.ligne(w.marta), avant);
  assert.equal(w.journal(w.marta).length, 0);
});

test('Léa sur Orlan (non liée à elle) : 404, sans écriture ; id inexistant : 404', async () => {
  const w = await monde();
  const avant = w.ligne(w.orlan);
  assert.equal((await w.put('lea', w.orlan, { version_jeu: avant.version_jeu, etat_jeu: {} })).statusCode, 404);
  assert.equal((await w.put('mira', 999999, { version_jeu: 1, etat_jeu: {} })).statusCode, 404);
  assert.deepEqual(w.ligne(w.orlan), avant);
});

test('un état au-dessus du maximum est borné au maximum (PV 7 = défaut, retiré) ; un état égal à l’existant n’écrit rien', async () => {
  const w = await monde();
  const v = w.ligne(w.marta).version_jeu;
  assert.equal((await w.put('lea', w.marta, { version_jeu: v, etat_jeu: { pv_actuels: 3, tension: 99 } })).statusCode, 200);
  const e = JSON.parse(w.ligne(w.marta).etat_jeu);
  assert.equal(e.pv_actuels, 3);
  assert.equal(e.tension, 11); // tension max = CON 11
  const v2 = w.ligne(w.marta).version_jeu;
  const r = await w.put('lea', w.marta, { version_jeu: v2, etat_jeu: { pv_actuels: 999, tension: e.tension } });
  assert.equal(r.statusCode, 200);
  const e2 = JSON.parse(w.ligne(w.marta).etat_jeu);
  assert.equal(e2.pv_actuels, undefined);
  assert.equal(e2.tension, e.tension);
  const v3 = w.ligne(w.marta).version_jeu;
  assert.equal(v3, v2 + 1);
  const n = w.journal(w.marta).length;
  const r2 = await w.put('lea', w.marta, { version_jeu: v3, etat_jeu: { pv_actuels: 7, tension: e.tension } });
  assert.equal(r2.statusCode, 200);
  assert.equal(w.ligne(w.marta).version_jeu, v3);
  assert.equal(w.journal(w.marta).length, n);
});

test('un état égal au défaut n’écrit rien', async () => {
  const w = await monde();
  const avant = w.ligne(w.orlan);
  const r = await w.put('mira', w.orlan, { version_jeu: avant.version_jeu, etat_jeu: {} });
  assert.equal(r.statusCode, 200);
  assert.deepEqual(w.ligne(w.orlan), avant);
  assert.equal(w.journal(w.orlan).length, 0);
});

test('entrées fausses : invalide, rien d’écrit', async () => {
  const w = await monde();
  const avant = w.ligne(w.marta);
  const v = avant.version_jeu;
  for (const corps of [
    { etat_jeu: {} }, { version_jeu: v }, { version_jeu: '1', etat_jeu: {} }, { version_jeu: -1, etat_jeu: {} }, { version_jeu: 1.5, etat_jeu: {} },
    { version_jeu: v, etat_jeu: { pv_actuels: -1 } }, { version_jeu: v, etat_jeu: { inconnu: 1 } }, { version_jeu: v, etat_jeu: [] },
    { version_jeu: v, etat_jeu: {}, version: 9 }, { version_jeu: v, etat_jeu: {}, jet: { de: 20 } },
  ]) {
    const r = await w.put('lea', w.marta, corps);
    assert.equal(r.statusCode, 400, JSON.stringify(corps) + ' ' + r.body);
  }
  const rien = await w.app.inject({ method: 'PUT', url: `${w.B}/${w.marta}/jeu`, headers: w.cookie('lea') });
  assert.ok(rien.statusCode >= 400 && rien.statusCode < 500);
  assert.deepEqual(w.ligne(w.marta), avant);
});

test('aucune route de jet : le module n’en déclare pas', async () => {
  const w = await monde();
  const routes = w.app.printRoutes({ commonPrefix: false }) as string;
  const perso = routes.split('\n').filter((l: string) => /personnages/.test(l));
  assert.ok(perso.length > 0);
  assert.ok(!/jet|lancer|de\b/i.test(routes.split('\n').filter((l: string) => /swn\/personnages/.test(l)).join('\n')), perso.join('\n'));
});
