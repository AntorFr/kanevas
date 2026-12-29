// The activation rule of the session (AD-seance-1, session model § 9.2): as a pure function, then through the service.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
import type { ContributionSeance, DeclarationAide, DeclarationModule } from '../declaration.js';
import type { ModuleSeance } from './seance/contrat.js';

const { CLE_SOCLE_SEANCE, refusActivationSeance } = await import('./activation.js');
const { poserModules, verifierRegistre } = await import('../registre.js');
const { swn } = await import('../swn/index.js');
const { table } = await import('./index.js');

const moduleSeance = (cle: string, role: ModuleSeance['role']): ModuleSeance => ({
  cle, role, regles: 1, forme: 1, commandes: {}, chemins: [],
  vide: () => ({}), valider: (brut) => ({ etat: brut }), migrer: (etat) => etat, decider: () => ({ entrees: [] }),
  vue: () => ({}), dire: () => '',
});
const contribution = (genre: string): ContributionSeance => ({
  modules: () => [moduleSeance('jeu/heros', 'entite')], mesures: [],
  genresParticipant: [{ genre, module: 'jeu/heros', libelle: 'Héros' }], genresElement: [],
  lies: () => [], amorcer: () => ({}), reserve: () => [], descendre: () => ({}), contexte: (part) => part,
  proposerReport: () => [], reporter: () => ({ ecarts: [], durables: [] }),
});
const outil = (cle: string, libelle: string, seance?: ContributionSeance): DeclarationAide => ({
  cle, libelle, description: 'd', type: 'aide', portee: 'tous', dependances: [], visibiliteParDefaut: { mj: true, joueur: false },
  usages: [], reglages: {}, ecran: { libelle, icone: 'Map', phrase: 'Une phrase', groupe: 'systeme' }, seance,
});
const regles = outil('jeu/regles', 'Règles du jeu', contribution('jeu/heros'));
const variante = outil('jeu/variante', 'Variante', contribution('jeu/heros'));
const carnet = outil('jeu/carnet', 'Carnet');
const jeu: DeclarationModule = { nom: 'jeu', libelle: 'Jeu', reglagesCommuns: {}, outils: [regles, variante, carnet] };
const socle = table.outils[0]!;
const aucune = () => null;

test('règle pure : un outil qui contribue ne s\'active que si la séance est active', () => {
  assert.equal(CLE_SOCLE_SEANCE, 'table/seance');
  assert.equal(socle.cle, CLE_SOCLE_SEANCE);
  assert.deepEqual(refusActivationSeance({ outil: regles, active: true, actifs: [carnet], seanceOuverte: aucune }),
    { detail: 'seance_socle', message: 'Règles du jeu demande la séance de jeu : activez-la d\'abord.' });
  assert.equal(refusActivationSeance({ outil: regles, active: true, actifs: [socle, carnet], seanceOuverte: aucune }), null);
  assert.equal(refusActivationSeance({ outil: carnet, active: true, actifs: [], seanceOuverte: aucune }), null, 'un outil sans contribution n\'est pas concerné');
});

test('règle pure : la séance ne se coupe pas tant qu\'un outil qui y contribue est actif', () => {
  assert.deepEqual(refusActivationSeance({ outil: socle, active: false, actifs: [carnet, regles], seanceOuverte: aucune }),
    { detail: 'seance_contribution', message: 'Règles du jeu demande Séance : désactivez-le d\'abord.' });
  assert.equal(refusActivationSeance({ outil: socle, active: false, actifs: [carnet], seanceOuverte: aucune }), null);
  assert.equal(refusActivationSeance({ outil: socle, active: true, actifs: [], seanceOuverte: aucune }), null);
});

test('règle pure : un outil qui contribue ne se coupe pas tant qu\'une séance ouverte joue avec un de ses modules', () => {
  const demandes: string[][] = [];
  const ouverte = (modules: readonly string[]) => { demandes.push([...modules]); return { titre: 'La régate d\'hiver' }; };
  assert.deepEqual(refusActivationSeance({ outil: regles, active: false, actifs: [socle], seanceOuverte: ouverte }),
    { detail: 'seance_ouverte', message: 'La séance « La régate d\'hiver » est ouverte et joue avec Règles du jeu : fermez-la d\'abord.' });
  assert.deepEqual(demandes, [['jeu/heros']]);
  assert.equal(refusActivationSeance({ outil: regles, active: false, actifs: [socle], seanceOuverte: aucune }), null);
  assert.equal(refusActivationSeance({ outil: regles, active: true, actifs: [socle], seanceOuverte: ouverte }), null, 'on ne regarde les séances qu\'à la coupure');
});

test('règle pure : deux outils actifs qui apportent le même genre, le second est refusé', () => {
  assert.deepEqual(refusActivationSeance({ outil: variante, active: true, actifs: [socle, regles], seanceOuverte: aucune }),
    { detail: 'seance_genre', message: 'Variante et Règles du jeu apportent le même genre « jeu/heros » : un seul des deux peut être actif.' });
  const autre = outil('jeu/autre', 'Autre', { ...contribution('jeu/marin') });
  assert.equal(refusActivationSeance({ outil: autre, active: true, actifs: [socle, regles], seanceOuverte: aucune }), null);
  const effet = (o: DeclarationAide): DeclarationAide => ({ ...o, seance: { ...o.seance!, genresParticipant: [],
    genresEffet: [{ effet: 'jeu/lumiere', schema: z.strictObject({ effet: z.literal('jeu/lumiere') }), appliquer: () => ({ ecarts: [] }) }] } });
  assert.equal(refusActivationSeance({ outil: effet(variante), active: true, actifs: [socle, effet(regles)], seanceOuverte: aucune })?.detail, 'seance_genre');
});

poserModules([swn, table, jeu]);
const { migrate, openDb } = await import('../../db/db.js');
const { assurerCompte } = await import('../../services/comptes.js');
const { creerEtRattacherSysteme, rattacherSysteme } = await import('../../services/systemes.js');
const { creerUnivers } = await import('../../services/univers.js');
const { poserActivation, resoudreOutil } = await import('../../services/outils.js');
type Db = ReturnType<typeof openDb>;

const U = (id: number) => ({ niveau: 'univers' as const, id });
const S = (id: number) => ({ niveau: 'systeme' as const, id });
function err(fn: () => unknown) {
  try { fn(); } catch (e: any) { return { code: e.code as string, detail: e.detail as string | undefined, message: e.message as string }; }
  return assert.fail('aucune erreur levée');
}
/** Antor: GM of two universes attached to one game system he owns. */
function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const antor = assurerCompte(db, 'antor').id;
  const u1 = creerUnivers(db, antor, { nom: 'U1' }).id;
  const u2 = creerUnivers(db, antor, { nom: 'U2' }).id;
  const sys = creerEtRattacherSysteme(db, antor, u1, { nom: 'Sys' }).id;
  rattacherSysteme(db, antor, u2, sys);
  return { db, antor, u1, u2, sys };
}
/** An open session of a universe that holds one space of a module: the rows the rule reads, laid by hand. */
let numero = 0;
function seanceOuverte(db: Db, universId: number, titre: string, module: string, statut = 'ouverte'): number {
  const le = '2031-03-04T19:00:00.000Z';
  const id = Number(db.prepare('INSERT INTO seance_seances (univers_id, cle, titre, statut, cree_le, modifie_le) VALUES (?, ?, ?, ?, ?, ?)')
    .run(universId, `seance-${++numero}`, titre, statut, le, le).lastInsertRowid);
  db.prepare(`INSERT INTO seance_etats (seance_id, espace, module, forme, etat, pli, depart, modifie_le) VALUES (?, 'j.antor', ?, 1, '{}', '{}', '{}', ?)`)
    .run(id, module, le);
  return id;
}

test('le registre accepte les deux outils de la séance et un module d\'essai qui contribue', () => {
  verifierRegistre();
});

test('activer swn/seance sans swn/personnages est refusé ; avec ses dépendances mais sans la séance aussi', () => {
  const { db, antor, u1 } = monde();
  assert.deepEqual(err(() => poserActivation(db, antor, U(u1), 'swn/seance', true)),
    { code: 'conflit', detail: 'dependance', message: 'Règles de séance demande Personnages : activez-le d\'abord.' });
  poserActivation(db, antor, U(u1), 'swn/personnages', true);
  assert.equal(err(() => poserActivation(db, antor, U(u1), 'swn/seance', true)).detail, 'dependance', 'il manque encore les vaisseaux');
  poserActivation(db, antor, U(u1), 'swn/vaisseaux', true);
  assert.deepEqual(err(() => poserActivation(db, antor, U(u1), 'swn/seance', true)),
    { code: 'conflit', detail: 'seance_socle', message: 'Règles de séance demande la séance de jeu : activez-la d\'abord.' });
  assert.equal(resoudreOutil(db, u1, 'swn/seance').active, false, 'le refus ne laisse rien d\'écrit');
  poserActivation(db, antor, U(u1), 'table/seance', true);
  poserActivation(db, antor, U(u1), 'swn/seance', true);
  assert.equal(resoudreOutil(db, u1, 'swn/seance').active, true);
  assert.equal(resoudreOutil(db, u1, 'table/seance').active, true);
});

test('la séance ne se coupe pas tant que swn/seance est actif, puis se coupe', () => {
  const { db, antor, u1 } = monde();
  for (const cle of ['swn/personnages', 'swn/vaisseaux', 'table/seance', 'swn/seance']) poserActivation(db, antor, U(u1), cle, true);
  assert.deepEqual(err(() => poserActivation(db, antor, U(u1), 'table/seance', false)),
    { code: 'conflit', detail: 'seance_contribution', message: 'Règles de séance demande Séance : désactivez-le d\'abord.' });
  assert.equal(resoudreOutil(db, u1, 'table/seance').active, true);
  assert.equal(err(() => poserActivation(db, antor, U(u1), 'swn/personnages', false)).detail, 'dependant');
  poserActivation(db, antor, U(u1), 'swn/seance', false);
  poserActivation(db, antor, U(u1), 'table/seance', false);
  assert.equal(resoudreOutil(db, u1, 'table/seance').active, false);
});

test('la séance seule s\'active et se coupe sans rien demander', () => {
  const { db, antor, u1, sys } = monde();
  poserActivation(db, antor, S(sys), 'table/seance', true);
  assert.equal(resoudreOutil(db, u1, 'table/seance').active, true);
  poserActivation(db, antor, U(u1), 'table/seance', false);
  poserActivation(db, antor, U(u1), 'table/seance', null);
  poserActivation(db, antor, S(sys), 'table/seance', false);
  assert.equal(resoudreOutil(db, u1, 'table/seance').active, false);
});

test('un outil qui contribue ne se coupe pas tant qu\'une séance ouverte de l\'univers a un espace d\'un de ses modules ; le refus la nomme', () => {
  const { db, antor, u1, u2 } = monde();
  for (const u of [u1, u2]) for (const cle of ['table/seance', 'jeu/regles']) poserActivation(db, antor, U(u), cle, true);
  const close = seanceOuverte(db, u1, 'La veillée', 'jeu/heros', 'close');
  seanceOuverte(db, u1, 'Les préparatifs', 'jeu/heros', 'preparee');
  seanceOuverte(db, u1, 'Une autre table', 'autre/heros');
  seanceOuverte(db, u2, 'La régate d\'hiver', 'jeu/heros');
  poserActivation(db, antor, U(u1), 'jeu/regles', false);
  assert.equal(resoudreOutil(db, u1, 'jeu/regles').active, false, 'une séance close ou préparée, ou d\'un autre module, ne retient rien');
  assert.deepEqual(err(() => poserActivation(db, antor, U(u2), 'jeu/regles', false)), { code: 'conflit', detail: 'seance_ouverte',
    message: 'La séance « La régate d\'hiver » est ouverte et joue avec Règles du jeu : fermez-la d\'abord.' });
  assert.equal(resoudreOutil(db, u2, 'jeu/regles').active, true);
  db.prepare(`UPDATE seance_seances SET statut = 'close' WHERE univers_id = ?`).run(u2);
  poserActivation(db, antor, U(u2), 'jeu/regles', false);
  assert.equal((db.prepare('SELECT statut FROM seance_seances WHERE id = ?').get(close) as { statut: string }).statut, 'close');
});

test('au niveau du système : la coupure regarde chaque univers qui en hérite, pas celui qui garde l\'outil', () => {
  const { db, antor, u1, u2, sys } = monde();
  for (const cle of ['table/seance', 'jeu/regles']) poserActivation(db, antor, S(sys), cle, true);
  seanceOuverte(db, u2, 'La régate d\'hiver', 'jeu/heros');
  assert.equal(err(() => poserActivation(db, antor, S(sys), 'jeu/regles', false)).detail, 'seance_ouverte');
  assert.equal(resoudreOutil(db, u1, 'jeu/regles').active, true);
  poserActivation(db, antor, U(u2), 'jeu/regles', true);
  poserActivation(db, antor, S(sys), 'jeu/regles', false);
  assert.equal(resoudreOutil(db, u1, 'jeu/regles').active, false);
  assert.equal(resoudreOutil(db, u2, 'jeu/regles').active, true, 'l\'univers qui joue garde ses règles');
  assert.equal(err(() => poserActivation(db, antor, U(u2), 'jeu/regles', null)).detail, 'seance_ouverte', 'hériter du système couperait l\'outil');
});

test('deux outils qui apportent le même genre : le second est refusé à l\'activation', () => {
  const { db, antor, u1 } = monde();
  for (const cle of ['table/seance', 'jeu/regles']) poserActivation(db, antor, U(u1), cle, true);
  assert.deepEqual(err(() => poserActivation(db, antor, U(u1), 'jeu/variante', true)), { code: 'conflit', detail: 'seance_genre',
    message: 'Variante et Règles du jeu apportent le même genre « jeu/heros » : un seul des deux peut être actif.' });
  poserActivation(db, antor, U(u1), 'jeu/regles', false);
  poserActivation(db, antor, U(u1), 'jeu/variante', true);
  poserActivation(db, antor, U(u1), 'jeu/carnet', true);
  assert.equal(resoudreOutil(db, u1, 'jeu/variante').active, true);
});

test('au niveau du système, la règle juge aussi chaque univers qui hérite : couper la séance y est refusé tant qu\'un univers garde ses règles', () => {
  const { db, antor, u1, u2, sys } = monde();
  poserActivation(db, antor, S(sys), 'table/seance', true);
  poserActivation(db, antor, U(u2), 'jeu/regles', true);
  assert.deepEqual(err(() => poserActivation(db, antor, S(sys), 'table/seance', false)), { code: 'conflit', detail: 'seance_contribution',
    message: 'Univers « U2 » : Règles du jeu demande Séance : désactivez-le d\'abord.' });
  assert.equal(resoudreOutil(db, u2, 'table/seance').active, true, 'le refus ne laisse rien d\'écrit');
  assert.equal(resoudreOutil(db, u1, 'table/seance').active, true);
  poserActivation(db, antor, U(u2), 'table/seance', true);
  poserActivation(db, antor, S(sys), 'table/seance', false);
  assert.equal(resoudreOutil(db, u1, 'table/seance').active, false, 'l\'univers qui hérite suit le système');
  assert.equal(resoudreOutil(db, u2, 'table/seance').active, true, 'l\'univers qui a sa propre valeur n\'est pas jugé : rien n\'y change');
  assert.equal(resoudreOutil(db, u2, 'jeu/regles').active, true);
});

test('au niveau du système : activer des règles est refusé si un univers qui en hérite a coupé la séance chez lui', () => {
  const { db, antor, u1, u2, sys } = monde();
  poserActivation(db, antor, S(sys), 'table/seance', true);
  poserActivation(db, antor, U(u1), 'table/seance', false);
  assert.deepEqual(err(() => poserActivation(db, antor, S(sys), 'jeu/regles', true)), { code: 'conflit', detail: 'seance_socle',
    message: 'Univers « U1 » : Règles du jeu demande la séance de jeu : activez-la d\'abord.' });
  assert.equal(resoudreOutil(db, u2, 'jeu/regles').active, false, 'rien n\'est écrit, même pour l\'univers qui pouvait');
  poserActivation(db, antor, U(u1), 'jeu/regles', false);
  poserActivation(db, antor, S(sys), 'jeu/regles', true);
  assert.equal(resoudreOutil(db, u2, 'jeu/regles').active, true);
  assert.equal(resoudreOutil(db, u1, 'jeu/regles').active, false, 'l\'univers sans séance garde ses règles coupées');
});

test('au niveau du système : un genre déjà apporté dans un univers qui hérite refuse le second outil, et nomme l\'univers', () => {
  const { db, antor, u2, sys } = monde();
  for (const cle of ['table/seance', 'jeu/regles']) poserActivation(db, antor, S(sys), cle, true);
  poserActivation(db, antor, S(sys), 'jeu/regles', false);
  poserActivation(db, antor, U(u2), 'jeu/regles', true);
  assert.deepEqual(err(() => poserActivation(db, antor, S(sys), 'jeu/variante', true)), { code: 'conflit', detail: 'seance_genre',
    message: 'Univers « U2 » : Variante et Règles du jeu apportent le même genre « jeu/heros » : un seul des deux peut être actif.' });
});
