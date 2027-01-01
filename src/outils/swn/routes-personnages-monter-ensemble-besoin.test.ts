import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Tests d'ensemble de kanevas-personnages-monter, écrits depuis le critère de sortie de la fiche (B-177, B-179, B-194, B-196, B-197,
// P-51, AD-personnages-monter-1, 4, 7, 9) — pas depuis le code. Porte : POST /api/univers/:id/outils/swn/personnages/:pid/actions et les
// GET qui le relisent, sur la graine du bouchon (Marta Venn, Lame niveau 1, 7 PV, 1 XP, liée à Léa ; Orlan Pike niveau 3, sans joueur ;
// Mira et Antor MJ ; Roxane joueuse sans personnage ; Teo non membre). Progression d'essai : niveau 2 à 2 XP, 3 à 5, 4 à 9 ; talent aux
// niveaux 2, 4, 6, 9 ; apprendre une compétence 1 point, la porter à 1 : 2 points, à 2 : 3 points (niveau 3 requis) ; premier +1
// d'attribut : 3 points. Attendus en dur.
process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { monterPersonnages, semerMondePersonnages } = await import('./monde-personnages.js');
const { encoderSession, SESSION_COOKIE } = await import('../../services/session.js');
const { poserPersonnage } = await import('../../services/swn/personnages.js');
const { appliquerCatalogue } = await import('../../services/catalogues.js');

const one = (app: any, sql: string, ...a: unknown[]) => app.db.prepare(sql).get(...a) as any;
const catalogueEssai = () => JSON.parse(readFileSync(new URL('./exemples/catalogue-essai-personnages.json', import.meta.url), 'utf8'));

async function monde() {
  const app = await monterPersonnages();
  assert.equal(semerMondePersonnages(app.db), true);
  const cid = (u: string) => one(app, 'SELECT id FROM comptes WHERE username = ?', u).id as number;
  const cookie = (u: string) => ({ cookie: `${SESSION_COOKIE}=${app.signCookie(encoderSession({ id: cid(u), groups: [] }))}` });
  const E = one(app, 'SELECT id FROM univers WHERE nom = ?', "Éneria d'essai").id as number;
  const B = `/api/univers/${E}/outils/swn/personnages`;
  const marta = one(app, "SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").id as number;
  const orlan = one(app, "SELECT id FROM swn_personnages WHERE cle = 'orlan-pike'").id as number;
  const get = (u: string, url: string) => app.inject({ method: 'GET', url: B + url, headers: cookie(u) });
  const send = (method: any, u: string, url: string, payload: unknown) => app.inject({ method, url: B + url, headers: cookie(u), payload: payload as any });
  const vue = async (u: string, id: number, q = '') => (await get(u, `/${id}${q}`)).json();
  const version = (id: number) => one(app, 'SELECT version FROM swn_personnages WHERE id = ?', id).version as number;
  const etat = (id: number) => one(app, 'SELECT histoire, etat_jeu, version, version_jeu FROM swn_personnages WHERE id = ?', id);
  const nbLignes = (id: number) => one(app, 'SELECT COUNT(*) AS n FROM historique WHERE personnage_id = ?', id).n as number;
  const agir = (u: string, id: number, action: any, q = '') => send('POST', u, `/${id}/actions${q}`, { version: version(id), action });
  const ok = async (u: string, id: number, action: any) => {
    const r = await agir(u, id, action);
    assert.equal(r.statusCode, 200, `${u} ${JSON.stringify(action)} : ${r.body}`);
    return r.json();
  };
  /** A refusal: the words, and nothing written (history, state of play, counters, journal). */
  const refus = async (u: string, id: number, action: any, raison: string | RegExp, q = '') => {
    const avant = etat(id), l = nbLignes(id);
    const r = await agir(u, id, action, q);
    assert.equal(r.statusCode, 400, `${u} ${JSON.stringify(action)} : ${r.statusCode} ${r.body}`);
    const msg = r.json().message as string;
    if (typeof raison === 'string') assert.equal(msg, raison, JSON.stringify(action)); else assert.match(msg, raison, JSON.stringify(action));
    assert.deepEqual(etat(id), avant);
    assert.equal(nbLignes(id), l);
    return r.json();
  };
  const xp = async (id: number, ajout: number) => assert.equal((await send('POST', 'mira', `/${id}/xp`, { ajout, version: version(id) })).statusCode, 200);
  const libre = async (id: number, v: boolean) => assert.equal((await send('PUT', 'mira', `/${id}/libre`, { libre: v, version: version(id) })).statusCode, 200);
  const poser = (nom: string, histoire: any, plus: Record<string, unknown> = {}) =>
    poserPersonnage(app.db, { compteId: cid('mira') }, E, { nom, histoire, xp: 100, compteId: cid('lea'), ...plus } as any).id;
  const catalogue = (changer: (c: any) => void) => {
    const c = catalogueEssai();
    c.version = `verif-${Math.random().toString(36).slice(2)}`;
    changer(c);
    appliquerCatalogue(app.db, { compteId: cid('antor') }, { niveau: 'univers', id: E }, 'swn/personnages', c);
  };
  return { app, E, cid, marta, orlan, get, send, vue, version, etat, nbLignes, agir, ok, refus, xp, libre, poser, catalogue };
}

const acheter = (type: string, id: string) => ({ geste: 'acheter', type, id });
const annuler = (type: string, id: string) => ({ geste: 'annuler_achat', type, id });
const des = (niveau: number, d: number[]) => ({ geste: 'poser_des_pv', niveau, des: d });
const PASSER = { geste: 'passer_niveau' }, DEFAIRE = { geste: 'annuler_niveau' };
const comp = (v: any, id: string) => v.options.competences.find((c: any) => c.id === id);
const attr = (v: any, id: string) => v.options.attributs.find((c: any) => c.id === id);
const niveauComp = (v: any, id: string) => v.fiche.competences.find((c: any) => c.cle === id)?.niveau;
const libres = (v: any) => v.options.points.reste;
const etapes = (v: any) => v.etapes ?? v.fiche.etapes;
const talentsPermis = (v: any) => v.options.talents.permis.map((t: any) => t.id).sort();

/** A Lame without the hit-point talent, level 1, 7 PV. */
const lame = (plus: Record<string, unknown> = {}) => ({
  classe: 'lame',
  creation: {
    methode: 'repartition', attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 }, espece: 'humain', historique: 'vagabond',
    mode_historique: 'rapide', gains_historique: [{ table: 'rapide', code: 'conduite' }, { table: 'rapide', code: 'bricolage' }],
    talents: [{ id: 'beau-parleur' }, { id: 'tireur-d-elite', competence_bonus: 'visee', source: 'guerrier' }], loisir: 'visee', pv: 7,
  },
  ...plus,
});
/** An invented psychic from an imported base: its discipline at level 0. */
const psy = (niveau = 1, plus: Record<string, unknown> = {}) => ({
  classe: 'medium',
  creation: { methode: 'import', instantane: { niveau, attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 }, competences: { resonance: 0 }, talents: [], techniques: [], pv_max: 6 } },
  ...plus,
});

test('B-197 : la marque est vide sur Marta et Orlan, pour Léa sur la sienne et pour Mira sur les deux', async () => {
  const w = await monde();
  assert.deepEqual((await w.vue('lea', w.marta)).problemes, []);
  assert.deepEqual((await w.vue('mira', w.marta)).problemes, []);
  assert.deepEqual((await w.vue('mira', w.orlan)).problemes, []);
});

test('B-179 : sans l’XP le niveau est refusé avec ce qui manque, rien n’est écrit ; accepté dès que le MJ a donné l’XP', async () => {
  const w = await monde();
  await w.refus('lea', w.marta, PASSER, 'Il manque 1 XP pour le niveau 2.');
  await w.xp(w.marta, 1);
  const l = w.nbLignes(w.marta), a = w.etat(w.marta);
  const v = await w.ok('lea', w.marta, PASSER);
  assert.equal(v.fiche.niveau, 2);
  assert.equal(v.version, a.version + 1);
  assert.equal(w.etat(w.marta).version_jeu, a.version_jeu);
  assert.equal(w.etat(w.marta).etat_jeu, a.etat_jeu);
  assert.equal(w.nbLignes(w.marta), l + 1);
  assert.equal(libres(v), 3);
  assert.deepEqual(etapes(v).map((e: any) => [e.nom, e.fait]), [['Points de vie', false], ['Un talent', false], ['Les points de compétence', false]]);
  assert.deepEqual(talentsPermis(v), ['beau-parleur', 'sportif', 'touche-a-tout']);
  assert.deepEqual(v.problemes, []);
});

test('B-179 : « modification libre » ouvre le niveau à l’instant ; levée ensuite, le niveau passé reste jouable et sans faute', async () => {
  const w = await monde();
  await w.libre(w.marta, true);
  assert.equal((await w.ok('lea', w.marta, PASSER)).fiche.niveau, 2);
  await w.libre(w.marta, false);
  const v = await w.ok('lea', w.marta, acheter('competence', 'furtivite'));
  assert.equal(niveauComp(v, 'furtivite'), 1);
  assert.deepEqual(v.problemes, []);
  await w.refus('lea', w.marta, PASSER, 'Il manque 4 XP pour le niveau 3.');
});

test('B-179 : l’XP reprise après le passage n’est pas un problème de règles et n’empêche pas d’acheter', async () => {
  const w = await monde();
  await w.xp(w.marta, 1);
  await w.ok('lea', w.marta, PASSER);
  await w.xp(w.marta, -1);
  assert.deepEqual((await w.vue('lea', w.marta)).problemes, []);
  await w.ok('lea', w.marta, acheter('competence', 'bagarre'));
});

test('bords : le niveau 20 est le dernier, même sous « modification libre »', async () => {
  const w = await monde();
  const id = w.poser('Doyen', psy(20), { xp: 1000 });
  await w.libre(id, true);
  await w.refus('lea', id, PASSER, 'Le niveau 20 est le dernier.');
});

test('B-177 B-179 : les points tombent du coût, la compétence trop chère est refusée avec sa raison, « annuler » les rend', async () => {
  const w = await monde();
  await w.xp(w.marta, 1);
  await w.ok('lea', w.marta, PASSER);
  let v = await w.ok('lea', w.marta, acheter('competence', 'furtivite'));
  assert.equal(niveauComp(v, 'furtivite'), 1);
  assert.equal(libres(v), 1);
  assert.equal(comp(v, 'conduite').ok, false);
  assert.equal(comp(v, 'conduite').raison, 'il faut 2 points, il en reste 1');
  await w.refus('lea', w.marta, acheter('competence', 'conduite'), 'il faut 2 points, il en reste 1');
  assert.equal(etapes(v).find((e: any) => e.nom === 'Les points de compétence').fait, true);
  v = await w.ok('lea', w.marta, annuler('competence', 'furtivite'));
  assert.equal(niveauComp(v, 'furtivite'), 0);
  assert.equal(libres(v), 3);
  assert.equal(etapes(v).find((e: any) => e.nom === 'Les points de compétence').fait, false);
});

test('B-177 : un attribut se monte, dit le modificateur d’après ; le second, trop cher, est refusé ; le psychique est interdit à la Lame', async () => {
  const w = await monde();
  await w.xp(w.marta, 1);
  let v = await w.ok('lea', w.marta, PASSER);
  assert.deepEqual([attr(v, 'CHA').score, attr(v, 'CHA').mod, attr(v, 'CHA').mod_apres, attr(v, 'CHA').cout], [7, -1, 0, 3]);
  assert.equal(comp(v, 'resonance'), undefined);
  await w.refus('lea', w.marta, acheter('competence', 'resonance'), /psychique/);
  v = await w.ok('lea', w.marta, acheter('attribut', 'CHA'));
  assert.equal(v.fiche.attributs.find((a: any) => a.id === 'CHA').score, 8);
  assert.equal(libres(v), 0);
  assert.equal(attr(v, 'FOR').ok, false);
  await w.refus('lea', w.marta, acheter('attribut', 'FOR'), attr(v, 'FOR').raison);
  v = await w.ok('lea', w.marta, annuler('attribut', 'CHA'));
  assert.equal(v.fiche.attributs.find((a: any) => a.id === 'CHA').score, 7);
});

test('bords : achat inconnu, annulation de ce qui n’a pas été acheté, achat sans niveau en cours — refusés sans écriture', async () => {
  const w = await monde();
  await w.refus('lea', w.marta, acheter('competence', 'furtivite'), /./);
  await w.xp(w.marta, 1);
  await w.ok('lea', w.marta, PASSER);
  for (const a of [acheter('competence', 'inexistante'), acheter('competence', 'constructor'), acheter('competence', '__proto__'),
    acheter('objet', 'besace'), acheter('attribut', 'CHANCE'), annuler('competence', 'conduite'), { geste: 'retirer_technique_gratuite', id: 'lecture-de-surface' },
    { geste: 'prendre_technique_gratuite', id: 'lecture-de-surface' }]) await w.refus('lea', w.marta, a, /./);
});

test('P-51 : un talent se prend, s’échange, et un talent déjà tenu au plus haut ou inconnu est refusé', async () => {
  const w = await monde();
  await w.xp(w.marta, 1);
  await w.ok('lea', w.marta, PASSER);
  await w.refus('lea', w.marta, { geste: 'choisir_talent', id: 'coriace' }, /./);
  let v = await w.ok('lea', w.marta, { geste: 'choisir_talent', id: 'sportif', niveau: 1 });
  assert.equal(v.fiche.talents.find((t: any) => t.id === 'sportif').pris_au, 2);
  assert.equal(etapes(v).find((e: any) => e.nom === 'Un talent').fait, true);
  v = await w.ok('lea', w.marta, { geste: 'choisir_talent', id: 'beau-parleur', niveau: 1 });
  assert.deepEqual(v.fiche.talents.map((t: any) => t.id).sort(), ['beau-parleur', 'coriace', 'tireur-d-elite']);
});

test('B-179 : au niveau 3 aucun talent ni étape de talent ; les points gardés au niveau 2 s’ajoutent', async () => {
  const w = await monde();
  await w.xp(w.marta, 4);
  await w.ok('lea', w.marta, PASSER);
  await w.ok('lea', w.marta, acheter('competence', 'bagarre'));
  const v = await w.ok('lea', w.marta, PASSER);
  assert.equal(v.fiche.niveau, 3);
  assert.equal(libres(v), 5);
  assert.equal(v.options.talents, null);
  assert.deepEqual(etapes(v).map((e: any) => e.nom), ['Points de vie', 'Les points de compétence']);
  await w.refus('lea', w.marta, { geste: 'choisir_talent', id: 'sportif' }, /./);
});

test('P-51 : les PV du niveau — calcul écrit, ancien maximum + 1 quand le jet ne le dépasse pas, bornes du maximum saisi, état de jeu intact', async () => {
  const w = await monde();
  const id = w.poser('Sans Coriace', lame());
  assert.equal((await w.send('PUT', 'lea', `/${id}/jeu`, { version_jeu: w.etat(id).version_jeu, etat_jeu: { pv_actuels: 3 } })).statusCode, 200);
  const vj = w.etat(id).version_jeu;
  await w.ok('lea', id, PASSER);
  let v = await w.ok('lea', id, des(2, [5, 2]));
  assert.equal(v.fiche.pv.max, 11);
  assert.equal(v.fiche.pv.actuels, 3);
  const n = v.pv_niveau ?? v.fiche.pv_niveau;
  assert.deepEqual([n.niveau, n.des, n.con, n.total, n.ancien, n.nouveau], [2, [5, 2], 0, 7, 7, 11]);
  assert.deepEqual(n.par_niveau, [{ nom: 'Lame', valeur: 2 }]);
  assert.equal(etapes(v).find((e: any) => e.nom === 'Points de vie').fait, true);
  assert.equal((await w.ok('lea', id, des(2, [1, 1]))).fiche.pv.max, 8);
  assert.equal((await w.ok('lea', id, des(2, [6, 6]))).fiche.pv.max, 16);
  for (const d of [[7, 1], [0, 3], [3], [3, 3, 3], [2.5, 3]]) await w.refus('lea', id, des(2, d), /./);
  await w.refus('lea', id, des(3, [1, 1, 1]), /./);
  for (const pv of [2.5, 0, -3, 7, 17]) await w.refus('lea', id, { geste: 'poser_pv', niveau: 2, pv }, /./);
  v = await w.ok('lea', id, { geste: 'poser_pv', niveau: 2, pv: 16 });
  assert.equal(v.fiche.pv.max, 16);
  assert.equal((v.pv_niveau ?? v.fiche.pv_niveau).des, null);
  assert.deepEqual(v.problemes, []);
  assert.equal(w.etat(id).version_jeu, vj);
});

test('P-51 : un talent de PV pris après le jet recalcule le maximum depuis les dés gardés', async () => {
  const w = await monde();
  const id = w.poser('Sans Coriace', lame());
  await w.ok('lea', id, PASSER);
  assert.equal((await w.ok('lea', id, des(2, [3, 4]))).fiche.pv.max, 11);
  assert.equal((await w.ok('lea', id, { geste: 'choisir_talent', id: 'coriace' })).fiche.pv.max, 13);
  assert.equal((await w.ok('lea', id, { geste: 'choisir_talent', id: 'sportif' })).fiche.pv.max, 11);
});

test('B-196 : la joueuse qui relance est refusée (403), le MJ relance et le journal le dit, même sur les mêmes dés', async () => {
  const w = await monde();
  await w.xp(w.marta, 1);
  await w.ok('lea', w.marta, PASSER);
  const relancer = (d: number[]) => ({ geste: 'relancer', jet: { type: 'pv_niveau', niveau: 2 }, des: d });
  await w.refus('mira', w.marta, relancer([2, 2]), /./);
  await w.ok('lea', w.marta, des(2, [3, 4]));
  const avant = w.etat(w.marta), l = w.nbLignes(w.marta);
  for (const [u, q] of [['lea', ''], ['mira', '?mode=joueur']] as const) {
    const r = await w.agir(u, w.marta, relancer([6, 6]), q);
    assert.equal(r.statusCode, u === 'lea' ? 403 : 404, `${u} ${r.body}`);
  }
  assert.deepEqual(w.etat(w.marta), avant);
  assert.equal(w.nbLignes(w.marta), l);
  let v = await w.ok('mira', w.marta, relancer([6, 5]));
  assert.equal(v.fiche.pv.max, 17);
  v = await w.ok('mira', w.marta, relancer([6, 5]));
  assert.equal(w.nbLignes(w.marta), l + 2);
  const j = (await w.get('lea', `/${w.marta}/journal`)).json().lignes;
  assert.deepEqual(j.slice(0, 2).map((x: any) => [x.geste, x.auteur.nom ?? x.auteur, x.detail?.niveau]), [['relancer', j[0].auteur.nom, 2], ['relancer', j[1].auteur.nom, 2]]);
  assert.match(JSON.stringify(j[0].auteur), /mira/i);
});

test('R-6 : un non-membre, une joueuse non liée et le MJ en mode joueur non lié ont « introuvable » ; un MJ lié en mode joueur monte', async () => {
  const w = await monde();
  await w.libre(w.marta, true);
  await w.libre(w.orlan, true);
  for (const [u, id, q] of [['teo', w.marta, ''], ['roxane', w.marta, ''], ['lea', w.orlan, ''], ['mira', w.orlan, '?mode=joueur']] as const) {
    const avant = w.etat(id);
    const r = await w.agir(u, id, PASSER, q);
    assert.equal(r.statusCode, 404, `${u} ${id} ${r.body}`);
    assert.deepEqual(w.etat(id), avant);
  }
  assert.equal((await w.send('PUT', 'mira', `/${w.orlan}/joueur`, { compteId: w.cid('mira') })).statusCode, 200);
  assert.equal((await w.agir('mira', w.orlan, PASSER, '?mode=joueur')).statusCode, 200);
});

test('AD-personnages-monter-4 : version périmée 409 sans écriture ; action d’une autre tranche « action_inconnue » ; corps illisible refusé', async () => {
  const w = await monde();
  await w.xp(w.marta, 1);
  const vieille = w.version(w.marta);
  await w.ok('lea', w.marta, PASSER);
  const avant = w.etat(w.marta), l = w.nbLignes(w.marta);
  for (const version of [vieille, vieille + 2]) {
    const r = await w.send('POST', 'lea', `/${w.marta}/actions`, { version, action: acheter('competence', 'bagarre') });
    assert.equal(r.statusCode, 409, r.body);
    assert.equal(r.json().code, 'personnage_modifie');
  }
  const inconnue = await w.agir('lea', w.marta, { geste: 'changer_creation' });
  assert.equal(inconnue.statusCode, 400);
  assert.match(inconnue.body, /action_inconnue/);
  for (const corps of [{ action: PASSER }, { version: avant.version }, { version: avant.version, action: 'passer_niveau' }, {}]) {
    const r = await w.send('POST', 'lea', `/${w.marta}/actions`, corps);
    assert.equal(r.statusCode, 400, `${JSON.stringify(corps)} ${r.body}`);
  }
  assert.deepEqual(w.etat(w.marta), avant);
  assert.equal(w.nbLignes(w.marta), l);
});

test('B-194 : annuler le passage recule niveau par niveau, efface dés et achats, et le journal nomme chaque niveau', async () => {
  const w = await monde();
  let v = await w.ok('mira', w.orlan, DEFAIRE);
  assert.equal(v.fiche.niveau, 2);
  v = await w.ok('mira', w.orlan, DEFAIRE);
  assert.equal(v.fiche.niveau, 1);
  assert.equal(niveauComp(v, 'corps-a-corps'), undefined);
  assert.equal(v.fiche.pv.max, 7);
  assert.ok(!v.fiche.talents.some((t: any) => t.id === 'sportif'));
  await w.refus('mira', w.orlan, DEFAIRE, /./);
  const j = (await w.get('mira', `/${w.orlan}/journal`)).json().lignes;
  assert.deepEqual(j.slice(0, 2).map((x: any) => [x.geste, x.detail?.niveau]), [['annuler_niveau', 2], ['annuler_niveau', 3]]);
});

test('B-192 : chaque geste du niveau laisse sa ligne avec ce qu’il nomme, même quand d’autres écritures s’intercalent', async () => {
  const w = await monde();
  await w.xp(w.marta, 1);
  await w.ok('lea', w.marta, PASSER);
  await w.ok('lea', w.marta, acheter('competence', 'bagarre'));
  assert.equal((await w.send('PUT', 'lea', `/${w.marta}/jeu`, { version_jeu: w.etat(w.marta).version_jeu, etat_jeu: { pv_actuels: 2 } })).statusCode, 200);
  await w.ok('lea', w.marta, acheter('competence', 'bagarre'));
  await w.xp(w.marta, 3);
  await w.ok('lea', w.marta, annuler('competence', 'bagarre'));
  await w.libre(w.marta, true);
  await w.ok('lea', w.marta, { geste: 'choisir_talent', id: 'sportif' });
  await w.ok('lea', w.marta, des(2, [3, 3]));
  await w.ok('lea', w.marta, { geste: 'poser_pv', niveau: 2, pv: 12 });
  const j = (await w.get('lea', `/${w.marta}/journal`)).json().lignes;
  const niveau = j.filter((x: any) => ['passer_niveau', 'acheter', 'annuler_achat', 'choisir_talent', 'poser_des_pv', 'poser_pv'].includes(x.geste));
  assert.deepEqual(niveau.map((x: any) => [x.geste, x.detail?.nom ?? x.detail?.niveau]), [
    ['poser_pv', 2], ['poser_des_pv', 2], ['choisir_talent', 'Sportif'], ['annuler_achat', 'Bagarre-1'], ['acheter', 'Bagarre-1'], ['acheter', 'Bagarre-0'], ['passer_niveau', 2],
  ]);
});

const rompu = () => lame({
  niveaux: [
    { niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'conduite' }], des: [3, 4] },
    { niveau: 3, achats: [{ type: 'competence', id: 'bagarre' }], des: [2, 5, 6] },
  ],
});
const bagarrePsy = (c: any) => { c.competences.find((x: any) => x.cle === 'bagarre').donnees = { psychique: true }; };
const LIGNE = 'Le niveau 3 achète Bagarre-0, qui n’est plus possible.'.replace('’', "'");

test('B-197 : un catalogue qui rend Bagarre psychique fait nommer le niveau 3 ; les PV s’écrivent, l’histoire est refusée, annuler le niveau 3 guérit', async () => {
  const w = await monde();
  const id = w.poser('Rompu', rompu());
  assert.deepEqual((await w.vue('lea', id)).problemes, []);
  w.catalogue(bagarrePsy);
  let v = await w.vue('lea', id);
  assert.deepEqual(v.problemes, [LIGNE]);
  assert.deepEqual((await w.vue('mira', id)).problemes, [LIGNE]);
  assert.equal((await w.send('PUT', 'lea', `/${id}/jeu`, { version_jeu: v.version_jeu, etat_jeu: { pv_actuels: 2 } })).statusCode, 200);
  assert.equal((await w.vue('lea', id)).fiche.pv.actuels, 2);
  const offres = [...v.options.competences, ...v.options.attributs];
  assert.ok(offres.length > 5);
  assert.deepEqual(offres.filter((o: any) => o.ok), []);
  assert.deepEqual([...new Set(offres.map((o: any) => o.raison))], [LIGNE]);
  await w.libre(id, true);
  await w.refus('lea', id, PASSER, LIGNE);
  await w.refus('lea', id, acheter('competence', 'furtivite'), LIGNE);
  await w.refus('lea', id, des(3, [6, 6, 6]), LIGNE);
  v = await w.ok('lea', id, DEFAIRE);
  assert.deepEqual(v.problemes, []);
  assert.equal(v.fiche.niveau, 2);
  assert.equal((await w.ok('lea', id, PASSER)).fiche.niveau, 3);
});

test('B-197 : seul le premier niveau rompu est dit, et le MJ peut reculer depuis au-dessus', async () => {
  const w = await monde();
  const h = rompu();
  (h as any).niveaux[0].achats = [{ type: 'competence', id: 'bagarre' }];
  (h as any).niveaux[1].achats = [{ type: 'competence', id: 'corps-a-corps' }];
  (h as any).niveaux.push({ niveau: 4, talent: { id: 'coriace' }, achats: [{ type: 'competence', id: 'bagarre' }], des: [6, 6, 6, 6] });
  const id = w.poser('Deux fois rompu', h);
  w.catalogue(bagarrePsy);
  assert.deepEqual((await w.vue('lea', id)).problemes, ["Le niveau 2 achète Bagarre-0, qui n'est plus possible."]);
  await w.ok('mira', id, DEFAIRE);
  await w.ok('mira', id, DEFAIRE);
  assert.deepEqual((await w.ok('mira', id, DEFAIRE)).problemes, []);
});

test('B-197 : l’achat rompu s’annule aussi à sa place et la marque redevient verte', async () => {
  const w = await monde();
  const id = w.poser('Rompu', rompu());
  w.catalogue(bagarrePsy);
  assert.deepEqual((await w.ok('lea', id, annuler('competence', 'bagarre'))).problemes, []);
});

test('B-197 : une entrée que le personnage nomme et que le catalogue n’a plus — aucune marque (null), la fiche se lit', async () => {
  const w = await monde();
  const id = w.poser('Rompu', rompu());
  w.app.db.prepare("DELETE FROM swn_catalogue_talents WHERE univers_id = ? AND cle = 'sportif'").run(w.E);
  const r = await w.get('lea', `/${id}`);
  assert.equal(r.statusCode, 200);
  assert.equal(r.json().problemes, null);
});

test('B-197 : jamais de problème pour une étape restée à faire ni pour un maximum saisi', async () => {
  const w = await monde();
  await w.libre(w.marta, true);
  assert.deepEqual((await w.ok('lea', w.marta, PASSER)).problemes, []);
  assert.deepEqual((await w.ok('lea', w.marta, PASSER)).problemes, []);
  assert.deepEqual((await w.ok('lea', w.marta, { geste: 'poser_pv', niveau: 3, pv: 27 })).problemes, []);
  // the catalogue moves under a typed maximum (Coriace no longer gives hit points: 18 is past 16): still no problem
  const id = w.poser('Sans Coriace', lame());
  await w.ok('lea', id, PASSER);
  await w.ok('lea', id, { geste: 'choisir_talent', id: 'coriace' });
  assert.equal((await w.ok('lea', id, { geste: 'poser_pv', niveau: 2, pv: 18 })).fiche.pv.max, 18);
  w.catalogue((c) => { delete c.talents.find((x: any) => x.cle === 'coriace').donnees.effets_calc; });
  assert.deepEqual((await w.vue('mira', id)).problemes, []);
});

const deuxTechniques = (c: any) => c.techniques.push({ cle: 'voile', nom: 'Voile', donnees: { discipline: 'resonance', niveau: 1 } });
const etapeGratuite = (v: any) => etapes(v).find((e: any) => /technique/.test(e.nom));
const techniques = (v: any) => v.fiche.techniques.map((t: any) => t.id).sort();

test('AD-personnages-12 : psychique importé — aucune gratuite au passage, une quand la discipline monte, acheter la dernière est refusé, prise, retirée, perdue avec la discipline', async () => {
  const w = await monde();
  const id = w.poser('Psi', psy());
  let v = await w.ok('lea', id, PASSER);
  assert.equal(etapeGratuite(v), undefined);
  assert.equal(v.options.gratuites, null);
  v = await w.ok('lea', id, acheter('competence', 'resonance'));
  assert.deepEqual([etapeGratuite(v).nom, etapeGratuite(v).fait], ['Une technique gratuite', false]);
  assert.deepEqual(v.problemes, []);
  assert.deepEqual(v.options.gratuites.choix.map((c: any) => c.id), ['lecture-de-surface']);
  await w.refus('lea', id, acheter('technique', 'lecture-de-surface'), /en prendre une gratuite au lieu de l'acheter/);
  v = await w.ok('lea', id, { geste: 'prendre_technique_gratuite', id: 'lecture-de-surface' });
  assert.equal(etapeGratuite(v).fait, true);
  assert.equal(libres(v), 1);
  assert.deepEqual(techniques(v), ['contact-d-esprit', 'lecture-de-surface']);
  v = await w.ok('lea', id, { geste: 'retirer_technique_gratuite', id: 'lecture-de-surface' });
  assert.equal(etapeGratuite(v).fait, false);
  assert.deepEqual(techniques(v), ['contact-d-esprit']);
  await w.ok('lea', id, { geste: 'prendre_technique_gratuite', id: 'lecture-de-surface' });
  v = await w.ok('lea', id, annuler('competence', 'resonance'));
  assert.equal(etapeGratuite(v), undefined);
  assert.deepEqual(techniques(v), ['contact-d-esprit']);
  assert.deepEqual(v.problemes, []);
  const j = (await w.get('lea', `/${id}/journal`)).json().lignes;
  const t = j.filter((x: any) => /technique_gratuite/.test(x.geste)).map((x: any) => [x.geste, x.detail?.nom]);
  assert.deepEqual(t, [['prendre_technique_gratuite', 'Lecture de surface'], ['retirer_technique_gratuite', 'Lecture de surface'], ['prendre_technique_gratuite', 'Lecture de surface']]);
});

test('B-177 : une technique achetée qui dépend de la discipline — « d’abord annuler » la nomme, puis tout se défait', async () => {
  const w = await monde();
  w.catalogue(deuxTechniques);
  const id = w.poser('Psi', psy());
  await w.ok('lea', id, PASSER);
  await w.ok('lea', id, acheter('competence', 'resonance'));
  await w.ok('lea', id, { geste: 'prendre_technique_gratuite', id: 'lecture-de-surface' });
  let v = await w.ok('lea', id, acheter('technique', 'voile'));
  assert.equal(libres(v), 0);
  await w.refus('lea', id, annuler('competence', 'resonance'), "d'abord annuler Voile");
  await w.ok('lea', id, annuler('technique', 'voile'));
  v = await w.ok('lea', id, annuler('competence', 'resonance'));
  assert.deepEqual(techniques(v), ['contact-d-esprit']);
  assert.equal(libres(v), 3);
});

test('AD-personnages-monter-9 : un talent ou une compétence masqués sont inconnus pour la joueuse, acceptés du MJ', async () => {
  const w = await monde();
  await w.xp(w.marta, 1);
  await w.ok('lea', w.marta, PASSER);
  w.app.db.prepare("UPDATE swn_catalogue_talents SET masque = 1 WHERE univers_id = ? AND cle = 'sportif'").run(w.E);
  w.app.db.prepare("UPDATE swn_catalogue_competences SET masque = 1 WHERE univers_id = ? AND cle = 'furtivite'").run(w.E);
  let v = await w.vue('lea', w.marta);
  assert.deepEqual(talentsPermis(v), ['beau-parleur', 'touche-a-tout']);
  assert.equal(comp(v, 'furtivite'), undefined);
  const inconnu = "Ce choix n'existe pas dans le catalogue.";
  await w.refus('lea', w.marta, { geste: 'choisir_talent', id: 'sportif' }, inconnu);
  await w.refus('lea', w.marta, { geste: 'choisir_talent', id: 'nimporte' }, inconnu);
  await w.refus('lea', w.marta, acheter('competence', 'furtivite'), inconnu);
  w.app.db.prepare("UPDATE swn_catalogue_talents SET masque = 1 WHERE univers_id = ? AND cle IN ('beau-parleur', 'touche-a-tout')").run(w.E);
  v = await w.vue('lea', w.marta);
  assert.equal(etapes(v).find((e: any) => e.nom === 'Un talent')?.fait ?? true, true);
  assert.equal(etapes(await w.vue('mira', w.marta)).find((e: any) => e.nom === 'Un talent').fait, false);
  v = await w.ok('mira', w.marta, { geste: 'choisir_talent', id: 'sportif' });
  assert.ok((await w.vue('lea', w.marta)).fiche.talents.some((t: any) => t.id === 'sportif'));
});

test('AD-personnages-monter-9 : la raison d’un talent écarté ne nomme jamais une compétence masquée à la joueuse, le MJ la lit', async () => {
  const w = await monde();
  w.catalogue((c) => {
    c.competences.push({ cle: 'precognition', nom: 'Précognition', donnees: { psychique: true } });
    c.talents.push({ cle: 'double-vue', nom: 'Double vue', donnees: { type: 'combat', competence_bonus: ['precognition', 'resonance'] } });
  });
  w.app.db.prepare("UPDATE swn_catalogue_competences SET masque = 1 WHERE univers_id = ? AND cle = 'precognition'").run(w.E);
  await w.xp(w.marta, 1);
  const passage = await w.ok('lea', w.marta, PASSER);
  for (const v of [passage, await w.vue('lea', w.marta)]) {
    const ecarte = v.options.talents.exclus.find((t: any) => t.id === 'double-vue');
    assert.equal(ecarte?.raison, 'Résonance est psychique : interdit ici');
    assert.doesNotMatch(JSON.stringify(v), /Précognition/i);
  }
  await w.refus('lea', w.marta, { geste: 'choisir_talent', id: 'double-vue', competence_bonus: 'precognition' }, /^(?!.*Précognition)/);
  assert.match(JSON.stringify((await w.vue('mira', w.marta)).options.talents), /Précognition/);
});

test('B-177 : entrée absente du catalogue — aucune option offerte, ni passage ni dés annoncés, la route refuse tout ajout sans rien écrire, et l’annulation reste', async () => {
  const w = await monde();
  // level 2 in progress, its talent still to take; the talent « Beau parleur » taken at creation then leaves the catalogue
  const id = w.poser('Entrée absente', lame());
  await w.libre(id, true);
  // nothing bought: 3 points left, so no refusal below can be for want of points
  let v = await w.ok('lea', id, PASSER);
  assert.deepEqual(v.gestes_niveau, { passer: true, refus_pv: null });
  assert.deepEqual(talentsPermis(v), ['coriace', 'sportif', 'touche-a-tout']);
  w.app.db.prepare("DELETE FROM swn_catalogue_talents WHERE univers_id = ? AND cle = 'beau-parleur'").run(w.E);
  for (const compte of ['lea', 'mira']) {
    v = await w.vue(compte, id);
    assert.equal(v.problemes, null, compte);
    assert.equal(v.gestes_niveau.passer, false, compte);
    assert.match(v.gestes_niveau.refus_pv, /absente? du catalogue/, compte);
    assert.deepEqual([...v.options.competences, ...v.options.attributs].filter((o: any) => o.ok), [], compte);
  }
  const absente = /absente? du catalogue/;
  await w.refus('lea', id, PASSER, absente);
  await w.refus('lea', id, acheter('competence', 'furtivite'), absente);
  await w.refus('lea', id, acheter('attribut', 'CHA'), absente);
  await w.refus('lea', id, { geste: 'choisir_talent', id: 'sportif' }, absente);
  await w.refus('lea', id, des(2, [6, 6]), v.gestes_niveau.refus_pv);
  await w.refus('lea', id, { geste: 'poser_pv', niveau: 2, pv: 12 }, v.gestes_niveau.refus_pv);
  v = await w.ok('lea', id, DEFAIRE);
  assert.equal(v.fiche.niveau, 1);
});

test('R-13 : le journal garde le nom d’un élément acheté ou annulé que le MJ a masqué depuis, sans le rendre aux offres ni au catalogue', async () => {
  const w = await monde();
  await w.xp(w.marta, 1);
  await w.ok('lea', w.marta, PASSER);
  assert.equal(niveauComp(await w.vue('lea', w.marta), 'bagarre'), undefined);
  await w.ok('lea', w.marta, acheter('competence', 'bagarre'));
  await w.ok('lea', w.marta, annuler('competence', 'bagarre'));
  await w.ok('lea', w.marta, { geste: 'choisir_talent', id: 'sportif' });
  await w.ok('lea', w.marta, { geste: 'choisir_talent', id: 'beau-parleur' });
  w.app.db.prepare("UPDATE swn_catalogue_competences SET masque = 1 WHERE univers_id = ? AND cle = 'bagarre'").run(w.E);
  w.app.db.prepare("UPDATE swn_catalogue_talents SET masque = 1 WHERE univers_id = ? AND cle = 'sportif'").run(w.E);

  const lus = async (compte: string) => {
    const r = await w.get(compte, `/${w.marta}/journal`);
    assert.equal(r.statusCode, 200, `${compte} ${r.body}`);
    return r.json().lignes.filter((x: any) => x.detail?.nom).map((x: any) => [x.geste, x.detail.nom]);
  };
  const attendu = [['choisir_talent', 'Beau parleur'], ['choisir_talent', 'Sportif'], ['annuler_achat', 'Bagarre-0'], ['acheter', 'Bagarre-0']];
  assert.deepEqual(await lus('lea'), attendu);
  assert.deepEqual(await lus('mira'), attendu);

  // hidden for what is offered and for the catalogue
  const v = await w.vue('lea', w.marta);
  assert.equal(comp(v, 'bagarre'), undefined);
  assert.deepEqual(talentsPermis(v).filter((t: string) => t === 'sportif'), []);
  assert.doesNotMatch(JSON.stringify(v), /Bagarre|Sportif/);
  const catalogue = await w.get('lea', '/catalogue');
  assert.equal(catalogue.statusCode, 200, catalogue.body);
  assert.match(catalogue.body, /Beau parleur/);
  assert.doesNotMatch(catalogue.body, /Bagarre|Sportif/);
  await w.refus('lea', w.marta, acheter('competence', 'bagarre'), "Ce choix n'existe pas dans le catalogue.");

  // and only for who may read it: not another player, nor the former one once unlinked
  assert.equal((await w.get('roxane', `/${w.marta}/journal`)).statusCode, 404);
  assert.equal((await w.send('PUT', 'mira', `/${w.marta}/joueur`, { compteId: null })).statusCode, 200);
  const apres = await w.get('lea', `/${w.marta}/journal`);
  assert.equal(apres.statusCode, 404, apres.body);
  assert.doesNotMatch(apres.body, /Bagarre|Sportif/);
});

// AD-personnages-17 : la progression est une entrée du catalogue ; modifiée, elle rejoue les personnages. Niveaux posés d'avance, chiffres
// inventés ici ; `progression` change les seuls champs donnés.
const progression = (champs: (d: any) => void) => (c: any) => champs(c.progression[0].donnees);
const deuxNiveaux = () => lame({
  niveaux: [
    { niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'bagarre' }], des: [3, 4] },
    { niveau: 3, achats: [{ type: 'competence', id: 'bagarre' }], des: [2, 5, 6] },
  ],
});

test('B-197 AD-personnages-17 : une progression qui renchérit l’achat du niveau 3 nomme le niveau 3 ; le jeu s’écrit, l’ajout est refusé', async () => {
  const w = await monde();
  const id = w.poser('Renchéri', deuxNiveaux());
  assert.deepEqual((await w.vue('lea', id)).problemes, []);
  w.catalogue(progression((d) => { d.cout_competence[1].cout = 9; }));
  const v = await w.vue('lea', id);
  const ligne = "Le niveau 3 achète Bagarre-1, qui n'est plus possible.";
  assert.deepEqual(v.problemes, [ligne]);
  assert.equal((await w.send('PUT', 'lea', `/${id}/jeu`, { version_jeu: v.version_jeu, etat_jeu: { pv_actuels: 1 } })).statusCode, 200);
  await w.refus('lea', id, des(3, [6, 6, 6]), ligne);
  assert.deepEqual((await w.ok('lea', id, DEFAIRE)).problemes, []);
});

test('B-197 AD-personnages-17 : une progression qui ne donne plus de talent au niveau 2 nomme le niveau 2 et le talent', async () => {
  const w = await monde();
  const id = w.poser('Talent déplacé', deuxNiveaux());
  w.catalogue(progression((d) => { d.niveaux_talents = [3, 6]; }));
  assert.deepEqual((await w.vue('lea', id)).problemes, ["Le niveau 2 prend le talent Sportif, qui n'est plus possible."]);
});

test('B-197 AD-personnages-17 : un seuil d’XP relevé après coup n’est pas un problème ; seul le passage suivant le vérifie', async () => {
  const w = await monde();
  const id = w.poser('Seuils', deuxNiveaux(), { xp: 5 });
  w.catalogue(progression((d) => { [50, 60, 70].forEach((xp, i) => { d.table_xp[i + 1].xp = xp; }); d.table_xp.length = 4; }));
  assert.deepEqual((await w.vue('lea', id)).problemes, []);
  await w.refus('lea', id, PASSER, 'Il manque 65 XP pour le niveau 4.');
  await w.ok('lea', id, des(3, [6, 6, 6]));
});

test('B-197 AD-personnages-17 : un talent donné à un niveau déjà passé est une étape restée, jamais un problème, et se prend sur le dernier niveau', async () => {
  const w = await monde();
  const id = w.poser('Talent ajouté', deuxNiveaux());
  w.catalogue(progression((d) => { d.niveaux_talents = [2, 3]; }));
  let v = await w.vue('lea', id);
  assert.deepEqual(v.problemes, []);
  assert.equal(etapes(v).find((e: any) => e.nom === 'Un talent')?.fait, false);
  v = await w.ok('lea', id, { geste: 'choisir_talent', id: 'coriace' });
  assert.equal(v.fiche.talents.find((t: any) => t.id === 'coriace').pris_au, 3);
  assert.equal(etapes(v).find((e: any) => e.nom === 'Un talent').fait, true);
  assert.deepEqual(v.problemes, []);
});

test('P-51 AD-personnages-17 : les niveaux à talent et les seuils viennent de la progression du catalogue', async () => {
  const w = await monde();
  w.catalogue(progression((d) => { d.niveaux_talents = [3]; d.table_xp[1].xp = 4; }));
  await w.refus('lea', w.marta, PASSER, 'Il manque 3 XP pour le niveau 2.');
  await w.xp(w.marta, 4);
  let v = await w.ok('lea', w.marta, PASSER);
  assert.equal(v.options.talents, null);
  assert.deepEqual(etapes(v).map((e: any) => e.nom), ['Points de vie', 'Les points de compétence']);
  v = await w.ok('lea', w.marta, PASSER);
  assert.deepEqual(etapes(v).map((e: any) => e.nom), ['Points de vie', 'Un talent', 'Les points de compétence']);
});

// Targeted failure: judging an action without looking again at the levels below the one in progress (or with what an earlier judgement kept):
// a purchase, a talent or dice would go through at level 4 although level 2 no longer holds (B-197, AD-personnages-monter-1).
test('B-197 AD-personnages-monter-1: a broken level below the one in progress closes every addition at level 4 with the line of level 2, and the restored catalogue reopens it', async () => {
  const w = await monde();
  const h = lame({
    niveaux: [
      { niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'bagarre' }], des: [3, 4] },
      { niveau: 3, achats: [{ type: 'competence', id: 'conduite' }], des: [2, 5, 6] },
      { niveau: 4, talent: { id: 'coriace' }, achats: [], des: [3, 3, 3, 3] },
    ],
  });
  const id = w.poser('Rompu dessous', h);
  // an accepted action first: whatever was judged before the catalogue moved must not be served again
  assert.deepEqual((await w.ok('lea', id, acheter('competence', 'furtivite'))).problemes, []);
  await w.ok('lea', id, annuler('competence', 'furtivite'));

  w.catalogue(bagarrePsy);
  const ligne = "Le niveau 2 achète Bagarre-0, qui n'est plus possible.";
  await w.libre(id, true);
  const v = await w.vue('mira', id);
  assert.deepEqual(v.problemes, [ligne]);
  assert.equal(v.fiche.niveau, 4);
  const offres = [...v.options.competences, ...v.options.attributs];
  assert.ok(offres.length > 5);
  assert.deepEqual(offres.filter((o: any) => o.ok), []);
  assert.deepEqual([...new Set(offres.map((o: any) => o.raison))], [ligne]);
  assert.deepEqual(v.options.talents?.permis ?? [], []);
  assert.deepEqual(v.gestes_niveau, { passer: false, refus_pv: ligne });
  await w.refus('lea', id, PASSER, ligne);
  await w.refus('lea', id, acheter('competence', 'furtivite'), ligne);
  await w.refus('lea', id, acheter('attribut', 'FOR'), ligne);
  await w.refus('lea', id, { geste: 'choisir_talent', id: 'sportif' }, ligne);
  await w.refus('lea', id, des(4, [6, 6, 6, 6]), ligne);
  await w.refus('lea', id, { geste: 'poser_pv', niveau: 4, pv: 30 }, ligne);
  await w.refus('mira', id, { geste: 'relancer', jet: { type: 'pv_niveau', niveau: 4 }, des: [6, 6, 6, 6] }, ligne);

  w.catalogue(() => {});
  const retabli = await w.ok('lea', id, acheter('competence', 'furtivite'));
  assert.deepEqual(retabli.problemes, []);
  assert.equal(retabli.fiche.niveau, 4);
});

test('B-196 AD-personnages-5: a GM in Player mode on a character linked to them levels it as its player, and cannot reroll', async () => {
  const w = await monde();
  await w.libre(w.marta, true);
  assert.equal((await w.send('PUT', 'mira', `/${w.marta}/joueur`, { compteId: w.cid('mira') })).statusCode, 200);
  assert.equal((await w.agir('mira', w.marta, PASSER, '?mode=joueur')).statusCode, 200);
  assert.equal((await w.agir('mira', w.marta, des(2, [3, 4]), '?mode=joueur')).statusCode, 200);
  const avant = w.etat(w.marta), l = w.nbLignes(w.marta);
  const relancer = { geste: 'relancer', jet: { type: 'pv_niveau', niveau: 2 }, des: [6, 6] };
  const r = await w.agir('mira', w.marta, relancer, '?mode=joueur');
  assert.equal(r.statusCode, 403, r.body);
  assert.deepEqual(w.etat(w.marta), avant);
  assert.equal(w.nbLignes(w.marta), l);
  assert.equal((await w.ok('mira', w.marta, { ...relancer, des: [6, 5] })).fiche.pv.max, 17);
});
