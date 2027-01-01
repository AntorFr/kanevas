import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Exit criterion of kanevas-personnages-progression-calcul, by the routes, with the trial's progression and another one
// invented here: talents at 2, 3 and 7, other thresholds, other costs.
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
const personnagesEssai = () => JSON.parse(PERSONNAGES).personnages;
const catalogueEssai = () => JSON.parse(CATALOGUE);

const AUTRE = {
  table_xp: [{ niveau: 1, xp: 0 }, { niveau: 2, xp: 3 }, { niveau: 3, xp: 6 }, { niveau: 4, xp: 11 }, { niveau: 5, xp: 77 }],
  xp_par_niveau_suivant: 100,
  cout_competence: [
    { vers_niveau: 0, cout: 2, niveau_perso_min: 1 }, { vers_niveau: 1, cout: 1, niveau_perso_min: 1 },
    { vers_niveau: 2, cout: 6, niveau_perso_min: 2 },
  ],
  cout_attribut_table: [{ amelioration: 1, cout: 2, niveau_perso_min: 1 }, { amelioration: 2, cout: 9, niveau_perso_min: 1 }],
  niveaux_talents: [2, 3, 7],
};

/** Maëlle d'essai (two purchases of level 2: 1 + 2 points on the trial, 2 + 1 on the other) under another key and name. */
function maelle(cle: string, niveaux: unknown[], xp: number) {
  const p = personnagesEssai()[0];
  return { cle, xp, credits: 0, histoire: { ...p.histoire, identite: { nom: cle }, niveaux } };
}
const sportif = { id: 'sportif' }, parleur = { id: 'beau-parleur' };
const achats = [{ type: 'competence', id: 'corps-a-corps' }, { type: 'competence', id: 'conduite' }];
/** Built on the other: a talent at level 3, which the trial does not give. */
const NEUF = maelle('neuve', [{ niveau: 2, talent: sportif, achats, des: [3, 4] }, { niveau: 3, talent: parleur, des: [2, 5, 6] }], 7);
/** From before: talents at 2 and 4 (the trial's), none at 3. */
const ANCIEN = maelle('ancienne',
  [{ niveau: 2, talent: sportif, achats, des: [3, 4] }, { niveau: 3, des: [2, 5, 6] }, { niveau: 4, talent: parleur, des: [1, 2, 3, 4] }], 11);
/** Entered at level 3: the talent levels of the other are behind it. */
function importee() {
  const p = personnagesEssai()[1];
  const h = p.histoire;
  return { ...p, cle: 'importee', histoire: { ...h, identite: { nom: 'importee' }, creation: { ...h.creation, instantane: { ...h.creation.instantane, niveau: 3 } }, niveaux: [] } };
}

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const un = (sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as any;
  const cid = (u: string) => un('SELECT id FROM comptes WHERE username = ?', u).id as number;
  const E = un('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const jeton = creerJeton(app.db, cid('antor'), E, { nom: 'T', dureeJours: 30, outils: [T] }, app.horloge()).valeur;
  const porte = async (url: string, payload: unknown) => {
    const r = await app.inject({ method: 'PUT', url: `/api/v1/univers/${E}${url}`,
      headers: { authorization: `Bearer ${jeton}` }, payload: payload as any });
    assert.equal(r.statusCode, 200, r.body);
    return r.json() as any;
  };
  const importer = (...personnages: unknown[]) => porte(`/outils/${T}/personnages`, { personnages });
  const charger = async (donnees: unknown) => {
    const f = catalogueEssai();
    f.progression[0].donnees = donnees;
    f.version = 'autre';   // the version a character is stale against is the file's own
    assert.deepEqual((await porte(`/outils/${T}/catalogue?niveau=univers`, { version: f.version, catalogue: f.catalogue, progression: f.progression })).refus, []);
  };
  const mj = async (method: 'GET' | 'PUT' | 'POST' | 'PATCH', url: string, payload?: unknown) => {
    const r = await app.inject({ method, url: `/api/univers/${E}/outils/${T}${url}`, payload: payload as any,
      headers: { cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid('antor'), groups: [] }))}` } });
    return [r.statusCode, r.body === '' ? undefined : (r.json() as any)] as const;
  };
  const lire = async (cle: string) => {
    const [s, v] = await mj('GET', `/${un('SELECT id FROM swn_personnages WHERE cle = ?', cle).id}`);
    assert.equal(s, 200);
    return v;
  };
  return { app, importer, charger, mj, lire, un };
}

test('built on the other: refused under the trial with the module’s reason, accepted once the other is imported, and its sheet follows the other', async () => {
  const w = await monde();
  const avant = await w.importer(NEUF);
  assert.deepEqual(avant.refus, [{ cle: 'neuve', champ: 'histoire', raison: 'Niveau 3 : pas de nouveau talent à ce niveau' }]);
  await w.charger(AUTRE);
  const apres = await w.importer(NEUF);
  assert.deepEqual([apres.refus, apres.natures.personnages.creees], [[], 1]);

  const v = await w.lire('neuve');
  assert.equal(v.fiche.niveau, 3);
  assert.equal(v.fiche.xp_prochain, 11);
  assert.deepEqual(v.problemes, []);
  assert.ok(v.options.talents.permis.length > 0, 'the other gives a talent at level 3');
  assert.equal(v.options.competences.find((c: any) => c.id === 'bagarre').cout, 2);
  assert.equal(v.options.attributs[0].cout, 2);
});

test('from before: stale, `problemes` names the level the new table breaks, never the talent it adds; that one stays a step; nothing below an imported base', async () => {
  const w = await monde();
  const r = await w.importer(ANCIEN, importee());
  assert.deepEqual(r.refus, []);
  assert.deepEqual((await w.lire('ancienne')).problemes, []);
  await w.charger(AUTRE);

  const v = await w.lire('ancienne');
  assert.equal(v.perime, true);
  assert.deepEqual(v.problemes, ['Le niveau 4 prend le talent Beau parleur, qui n\'est plus possible.']);

  const base = await w.lire('importee');
  assert.equal(base.perime, true);
  assert.deepEqual(base.problemes, []);
  assert.deepEqual(base.fiche.etapes, []);
});

test('a talent the new table adds to the level in progress is a step, not a problem', async () => {
  const w = await monde();
  const jusqua3 = { ...ANCIEN, cle: 'au-trois', xp: 7, histoire: { ...ANCIEN.histoire, niveaux: ANCIEN.histoire.niveaux.slice(0, 2) } };
  assert.deepEqual((await w.importer(jusqua3)).refus, []);
  await w.charger(AUTRE);
  const v = await w.lire('au-trois');
  assert.deepEqual(v.problemes, []);
  assert.deepEqual(v.fiche.etapes.find((e: any) => e.nom === 'Un talent'), { nom: 'Un talent', fait: false });
});

test('without a progression: each recomputing write is 400 progression_absente, the list keeps the last level and class, linking a player passes', async () => {
  const w = await monde();
  assert.deepEqual((await w.importer(NEUF, importee())).refus.map((x: any) => x.cle), ['neuve']);
  const [, liste] = await w.mj('GET', '');
  w.app.db.prepare('DELETE FROM swn_catalogue_progression').run();
  const l = w.un("SELECT * FROM swn_personnages WHERE cle = 'importee'");
  const ecritures: ['PUT' | 'POST' | 'PATCH', string, unknown][] = [
    ['PUT', 'jeu', { version_jeu: l.version_jeu, etat_jeu: { pv_actuels: 3 } }],
    ['POST', 'actions', { action: { geste: 'passer_niveau' }, version: l.version }],
    ['POST', 'xp', { ajout: 1, version: l.version }],
    ['PUT', 'libre', { libre: true, version: l.version }],
    ['PATCH', 'identite', { nom: 'Autre', version: l.version }],
  ];
  for (const [methode, porte, corps] of ecritures) {
    const [s, v] = await w.mj(methode, `/${l.id}/${porte}`, corps);
    assert.deepEqual([s, v?.code], [400, 'progression_absente'], porte);
  }
  assert.deepEqual(w.un('SELECT * FROM swn_personnages WHERE id = ?', l.id), l);
  const sans = await w.lire('importee');
  assert.deepEqual([sans.manque, sans.fiche, sans.problemes], ['progression', {}, null]);
  const [, apres] = await w.mj('GET', '');
  const calcules = (x: any) => x.personnages.map((p: any) => [p.cle, p.niveau, p.classe]);
  assert.deepEqual(calcules(apres), calcules(liste));
  assert.deepEqual(apres.personnages.find((p: any) => p.cle === 'importee').niveau, 3);
  const lea = w.un("SELECT id FROM comptes WHERE username = 'lea'").id;
  const [s] = await w.mj('PUT', `/${l.id}/joueur`, { compteId: lea });
  assert.ok(s < 300, String(s));
});
