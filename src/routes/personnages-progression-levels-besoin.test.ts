import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Verification of kanevas-personnages-progression, by the routes (B-217): the sheet computes on the progression loaded at
// the system's level, the universe's replaces it whole (past the end of the table too), and a progression withdrawn from the
// universe is an absent one until it is restored or the universe gets its own. Every figure is invented and written by hand.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('../outils/swn/monde-personnages.js');
const { creerJeton } = await import('../services/jetons.js');
const { encoderSession, SESSION_COOKIE } = await import('../services/session.js');

/* eslint-disable @typescript-eslint/no-explicit-any */
const T = 'swn/personnages';
const PERSONNAGES = readFileSync(new URL('../outils/swn/exemples/personnages-essai.json', import.meta.url), 'utf8');
const CATALOGUE = readFileSync(new URL('../outils/swn/exemples/catalogue-essai-personnages.json', import.meta.url), 'utf8');

/** Two levels in the table, then 50 per level; learning at level 0 costs 4, a first attribute 8. */
const OF_THE_SYSTEM = {
  table_xp: [{ niveau: 1, xp: 0 }, { niveau: 2, xp: 3 }], xp_par_niveau_suivant: 50,
  cout_competence: [{ vers_niveau: 0, cout: 4, niveau_perso_min: 1 }, { vers_niveau: 1, cout: 9, niveau_perso_min: 1 }],
  cout_attribut_table: [{ amelioration: 1, cout: 8, niveau_perso_min: 1 }], niveaux_talents: [3],
};
/** Two levels in the table, then 30 per level; learning at level 0 costs 6, a first attribute 7. */
const OF_THE_UNIVERSE = {
  table_xp: [{ niveau: 1, xp: 0 }, { niveau: 2, xp: 4 }], xp_par_niveau_suivant: 30,
  cout_competence: [{ vers_niveau: 0, cout: 6, niveau_perso_min: 1 }],
  cout_attribut_table: [{ amelioration: 1, cout: 7, niveau_perso_min: 1 }], niveaux_talents: [],
};

/** A world with no progression at all, and two characters: one who passed level 2 and one entered at level 3. */
async function world() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const one = (sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as any;
  const account = (u: string) => one('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const E = one('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const token = creerJeton(app.db, account('antor'), E, { nom: 'T', dureeJours: 30, outils: [T] }, app.horloge()).valeur;
  const put = async (url: string, payload: unknown) => {
    const r = await app.inject({ method: 'PUT', url: `/api/v1/univers/${E}/outils/${T}${url}`,
      headers: { authorization: `Bearer ${token}` }, payload: payload as any });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as any;
  };
  const load = async (niveau: 'systeme' | 'univers', donnees: unknown) => {
    const f = JSON.parse(CATALOGUE);
    f.progression[0].donnees = donnees;
    assert.deepEqual((await put(`/catalogue?niveau=${niveau}`, { version: f.version, catalogue: f.catalogue, progression: f.progression })).refus, []);
  };
  const gm = async (method: 'GET' | 'PUT', url: string, payload?: unknown) => {
    const r = await app.inject({ method, url: `/api/univers/${E}/outils/${T}${url}`, payload: payload as any,
      headers: { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: account('antor'), groups: [] }))}` } });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as any;
  };
  const sheet = (cle: string) => gm('GET', `/${one('SELECT id FROM swn_personnages WHERE cle = ?', cle).id}`);

  const essai = JSON.parse(PERSONNAGES).personnages;
  const first = { ...essai[0], cle: 'first', xp: 3, histoire: { ...essai[0].histoire, identite: { nom: 'first' }, niveaux: [{ niveau: 2, talent: { id: 'sportif' }, des: [3, 4] }] } };
  const h = essai[1].histoire;
  const third = { ...essai[1], cle: 'third', histoire: { ...h, identite: { nom: 'third' },
    creation: { ...h.creation, instantane: { ...h.creation.instantane, niveau: 3 } }, niveaux: [] } };
  // The stub world carries the trial's progression at the universe's level: the characters enter on it, then it goes.
  assert.deepEqual((await put('/personnages', { personnages: [first, third] })).refus, []);
  app.db.prepare('DELETE FROM swn_catalogue_progression').run();
  return { put, load, gm, sheet, third };
}

const figures = async (w: Awaited<ReturnType<typeof world>>) => {
  const a = await w.sheet('first'), b = await w.sheet('third');
  return {
    nextOfFirst: a.fiche.xp_prochain, nextOfThird: b.fiche.xp_prochain,
    skill: a.options.competences.find((c: any) => c.id === 'bagarre').cout, attribute: a.options.attributs[0].cout,
  };
};

test('the sheet follows the system’s progression, then the universe’s in whole', async () => {
  const w = await world();
  await w.load('systeme', OF_THE_SYSTEM);
  // Level 3 is one past the table (3 + 50), level 4 two past it (3 + 2 × 50).
  assert.deepEqual(await figures(w), { nextOfFirst: 53, nextOfThird: 103, skill: 4, attribute: 8 });
  await w.load('univers', OF_THE_UNIVERSE);
  // 4 + 30 and 4 + 2 × 30.
  assert.deepEqual(await figures(w), { nextOfFirst: 34, nextOfThird: 64, skill: 6, attribute: 7 });
});

test('a progression withdrawn from the universe is absent there until restored, or until the universe has its own', async () => {
  const w = await world();
  await w.load('systeme', OF_THE_SYSTEM);
  const withdraw = (retire: boolean) => w.gm('PUT', '/catalogue/progression/progression/retrait', { retire });
  const absent = async () => {
    const v = await w.sheet('third');
    assert.deepEqual([v.manque, v.fiche, v.problemes], ['progression', {}, null]);
    const r = await w.put('/personnages', { personnages: [{ ...w.third, cle: 'other' }] });
    assert.deepEqual(r.refus, [{ cle: 'other', champ: 'histoire', raison: "La progression n'est pas au catalogue." }]);
  };

  await withdraw(true);
  await absent();
  assert.deepEqual((await w.gm('GET', '/catalogue')).natures.progression, []);
  // Loaded again at the system's level: the withdrawal holds.
  await w.load('systeme', OF_THE_UNIVERSE);
  await absent();

  await withdraw(false);
  assert.equal((await w.sheet('third')).fiche.xp_prochain, 64);

  await withdraw(true);
  await w.load('univers', OF_THE_SYSTEM);
  assert.equal((await w.sheet('third')).fiche.xp_prochain, 103);
});
