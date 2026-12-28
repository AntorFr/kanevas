// The episode `swn/espace` (session model § 5.4), played through the real core on invented ships and characters. The numeric
// cases are those of the sheet of rules: rounding, the captain, a crisis instead of a hit, the lead, the order.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { lecture } from '../../table/seance/appliquer.js';
import { verifierModuleSeance, type Hasard, type ModuleSeance, type Proposition } from '../../table/seance/contrat.js';
import type { Entree } from '../../table/seance/entree.js';
import { preparationEssai } from '../../table/seance/exemples/monde-fil.js';
import { moduleFil } from '../../table/seance/fil.js';
import { assemblerRegles, type Regles } from '../../table/seance/frontiere.js';
import { MODULES_ESSAI, Partie } from '../../table/seance/monde-noyau.js';
import { decideurSocle } from '../../table/seance/socle.js';
import type { EtatFil } from '../../table/seance/types-fil.js';
import type { Catalogue } from '../personnages/index.js';
import { espace, espacesARemettre, MODULE_ESPACE, schemaVueEspace, type ContexteEspace, type VueEspace, type VueMembre } from './espace.js';
import { degats, schemaEtatEspace, type EtatEspace, type JetEspace, type TirEspace } from './espace-regles.js';
import { COMBATS_RESOLUS_EXEMPLE, SEANCE_EXEMPLE } from './exemples/seance-exemple.js';
import { MESURES_PJ, modulePj, type AmorcePj } from './pj.js';
import type { CombatResolu } from './types-combat.js';
import { MESURES_VAISSEAU, vaisseau, type AmorceVaisseau, type EtatVaisseau } from './vaisseau.js';

// ── the invented world

const { catalogue: _nom, version, ...natures } = JSON.parse(readFileSync('src/outils/swn/exemples/catalogue-essai-personnages.json', 'utf8'));
const metiers = ['pilotage', 'tir', 'reparation', 'programmation', 'commandement'].map((cle) => ({ cle, nom: cle, donnees: {} }));
const CATALOGUE: Catalogue = { version, natures: { ...natures, competences: [...natures.competences, ...metiers] } };

/** A character of the real tool: attributes at 10 (+0) unless said, the skills said. */
const pj = (nom: string, id: number, attributs: Record<string, number>, competences: Record<string, number>, classe = 'ingenieux'): AmorcePj => ({
  source: { outil: 'swn/personnages', cle: nom, id, version: 1, version_jeu: 1, catalogue: '1.0', reglages: '1' },
  histoire: {
    classe, identite: { nom },
    creation: { methode: 'import', instantane: { niveau: 1, attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10, ...attributs }, competences, talents: [], techniques: [], pv_max: 8, ameliorations_attributs: 0, points_gardes: 0 } },
    equipement: [],
  },
  xp: 0, credits: 0, libre: false, jeu: {},
});
const [ILSE, DORIAN, TEO, MINA, NOE] = ['pj.ilse', 'pj.dorian', 'pj.teo', 'pj.mina', 'pj.noe'] as const;
const PERSONNAGES: Record<string, AmorcePj> = {
  // Pilot: skill 1, DEX +1, so +2; the starship captain: +1 and level 1; the gunner: skill 1, DEX +1.
  [ILSE]: pj('ilse', 1, { DEX: 14 }, { pilotage: 1 }), [DORIAN]: pj('dorian', 2, { DEX: 14 }, { tir: 1 }), [TEO]: pj('teo', 3, { INT: 14 }, { reparation: 2, programmation: 1 }),
  [MINA]: pj('mina', 4, {}, { commandement: 1 }), [NOE]: pj('noe', 5, {}, {}),
};

/** The ship of the players: a plain gun, a flak battery, a clumsy cannon; three systems; a drive of rating 2. */
const HERON: CombatResolu = {
  v: 1, origine: 'conception', conception: 'le-heron', classe: 'fregate', pv: 30, ca: 15, armure: 5, vitesse: 3, rang_moteur: 2,
  armes: [
    { id: 'canon', cle: 'canon', nom: 'Canon d’essai', degats: '2d6', perforant: 5, traits: [] },
    { id: 'batterie', cle: 'batterie', nom: 'Batterie d’essai', degats: '1d8', perforant: 0, traits: ['flak'] },
    { id: 'obusier', cle: 'obusier', nom: 'Obusier d’essai', degats: '3d6', perforant: 10, traits: ['peu_maniable'] },
  ],
  systemes: [{ id: 'baie/soin', nom: 'Baie de soin' }], equipage: { genre: 'joueurs' }, fiche: 'le-heron',
};
/** A fighter. */
const GUEPE: CombatResolu = {
  v: 1, origine: 'saisie', conception: null, classe: 'chasseur', pv: 8, ca: 15, armure: 0, vitesse: 5, rang_moteur: null,
  armes: [{ id: 'dard', cle: 'dard', nom: 'Dard', degats: '3d6', perforant: 0, traits: [] }], systemes: [], equipage: { genre: 'pnj', pc: 3, competence: 1 },
};
const depart = (cle: string, nom: string, combat: CombatResolu, fiche: string | null, id: number | null = fiche === null ? null : 7): AmorceVaisseau => ({ nom, combat, source: { outil: 'swn/seance', cle, fiche, id, version: 1, version_etat: null } });
const VAISSEAUX: Record<string, AmorceVaisseau> = {
  'le-heron': depart('le-heron', 'Le Héron', HERON, 'le-heron'), 'la-mante': depart('la-mante', 'La Mante', COMBATS_RESOLUS_EXEMPLE['la-mante']!, 'la-mante'),
  'le-butor': depart('le-butor', 'Le Butor', COMBATS_RESOLUS_EXEMPLE['le-butor']!, null), 'la-guepe': depart('la-guepe', 'La Guêpe', GUEPE, null),
};
const CONTEXTE: ContexteEspace & object = { personnages: { catalogue: CATALOGUE, reglages: { version: '1' } }, vaisseaux: VAISSEAUX } as ContexteEspace;

const H = 'vaisseau.le-heron';
const M = 'vaisseau.la-mante';
const B = 'choc.butor';
const EQUIPAGE = [{ participant: ILSE, postes: ['passerelle'] }, { participant: DORIAN, postes: ['artillerie'] }, { participant: TEO, postes: ['ingenierie', 'comms'] }, { participant: MINA, postes: ['capitaine'], capitaine_stellaire: true }];
const heron = { cle: 'heron', source: { participant: H }, camp: 'joueurs', equipiers: EQUIPAGE };
const mante = { cle: 'mante', source: { combat: 'la-mante' }, camp: 'ennemi' };
const butor = { cle: 'butor', source: { combat: 'le-butor' }, camp: 'ennemi' };
/** The installations that shoot weapons to dodge: only they have any. */
const tourelle = { cle: 'tourelle', nom: 'Tourelle du quai', armes: [{ cle: 'dard', nom: 'Dard', degats: '3d6', esquive: 9 }, { cle: 'tube', nom: 'Tube', degats: '2d6', bonus: 4 }] };
const rampe = { cle: 'rampe', nom: 'Rampe amie', camp: 'allie', armes: [{ cle: 'missile', nom: 'Missile d’essai', degats: '3d6', esquive: 8 }] };
const [TOURELLE, RAMPE] = ['installation.tourelle', 'installation.rampe'] as const;

type Donnees = { titre?: string; lignes: object[]; installations?: object[] };
const regles = (donnees: Donnees): Regles => assemblerRegles({
  fil: moduleFil(preparationEssai()) as unknown as ModuleSeance, socle: decideurSocle,
  element: (cle) => (cle === 'choc' ? { cle, genre: 'swn/engagement', forme: 1, section: null, position: 0, donnees: { titre: 'Choc d’essai', ...donnees } } : undefined),
  outils: [{
    modules: [modulePj as unknown as ModuleSeance, vaisseau as unknown as ModuleSeance, espace as unknown as ModuleSeance, { ...MODULES_ESSAI.figurant, cle: 'swn/pnj' }],
    mesures: [...MESURES_PJ, ...MESURES_VAISSEAU].map(({ nom }) => ({ nom })), systeme: CONTEXTE,
    genresParticipant: ['swn/pj', 'swn/vaisseau', 'swn/pnj'].map((genre) => ({ genre, module: genre })),
  }],
});
const E = 'episode:choc';
/** The fight « choc », in preparation. */
function prepare(donnees: Donnees = { lignes: [heron, mante, butor] }, graine = 7, attendus: readonly string[] = []): Partie {
  const p = new Partie(regles(donnees), graine);
  p.jouer(p.socle('ouvrir'), {}, { apport: [
    ...Object.entries(PERSONNAGES).map(([cle, amorce]) => ({ cle, genre: 'swn/pj', nom: amorce.source.cle, portee: 'seance', source: { outil: 'swn/personnages', cle: amorce.source.cle, id: amorce.source.id }, amorce })),
    { cle: H, genre: 'swn/vaisseau', nom: 'Le Héron', portee: 'seance', source: { outil: 'swn/seance', cle: 'le-heron', id: 7 }, amorce: VAISSEAUX['le-heron'] },
    ...attendus.map((cle) => ({ cle: `vaisseau.${cle}`, genre: 'swn/vaisseau', nom: VAISSEAUX[cle]!.nom, portee: 'seance' as const, source: { outil: 'swn/seance', cle, id: null }, amorce: VAISSEAUX[cle] })),
  ] });
  p.jouer(p.socle('soiree_ouvrir'));
  p.jouer(p.socle('episode_creer', { cle: 'choc', module: MODULE_ESPACE, element: 'choc' }));
  return p;
}
const cmd = (nom: string, donnees: object = {}, plus: object = {}) => ({ sorte: `${MODULE_ESPACE}:${nom}`, espace: E, donnees, ...plus });
const etat = (p: Partie): EtatEspace => p.etat<EtatEspace>(E);
const navire = (p: Partie, cle: string): EtatVaisseau => p.etat<EtatVaisseau>(`entite:${cle}`);
const pv = (p: Partie, cle: string): number => navire(p, cle).coque.pv;
/** The next dice, by the face they show; then the seeded ones. */
const dés = (p: Partie, ...faces: [face: number, sur: number][]): { hasard: Hasard } => {
  const reste = [...faces];
  return { hasard: { cle: () => p.hasard.cle(), reel: () => { const f = reste.shift(); return f === undefined ? p.hasard.reel() : (f[0] - 0.5) / f[1]; } } };
};
const joue = (p: Partie, nom: string, donnees: object = {}, plus: object = {}, ...faces: [number, number][]): string => p.jouer(cmd(nom, donnees, plus), {}, dés(p, ...faces));
const entree = (p: Partie, id: string): Entree => p.ligne(id).entree;
const filles = (p: Partie, id: string): Entree[] => p.seance.journal.flatMap((l) => (!('illisible' in l) && l.entree.cause === id ? [l.entree] : []));
/** The fight begun, the players' ship first (or the one said), with points to spare. */
function commence(donnees?: Donnees, premier: string = H): Partie {
  const p = prepare(donnees);
  for (const k of Object.keys(etat(p).vx)) joue(p, 'regler_tour', { ...(etat(p).vx[k]!.fixe ? { installation: k } : { vaisseau: k }), champ: 'initiative', valeur: k === premier ? 20 : 20 - etat(p).vx[k]!.ordre - 1 });
  joue(p, 'debuter');
  assert.equal(etat(p).courant, premier);
  if (!etat(p).vx[premier]!.fixe) joue(p, 'regler_tour', { vaisseau: premier, champ: 'pc', valeur: 20 });
  return p;
}
const suivant = (p: Partie, ...faces: [number, number][]): string => joue(p, 'suivant', { depuis_pas: etat(p).pas }, {}, ...faces);
const jetDe = (p: Partie, action: string): [string, JetEspace] => Object.entries(etat(p).jets).filter(([, j]) => j.action === action).at(-1)!;
const tirs = (p: Partie): [string, TirEspace][] => Object.entries(etat(p).tirs);
const dernierTir = (p: Partie): string => tirs(p).at(-1)![0];
/** A shot of the players' gunner, its damage said; gives its name. */
function tirer(p: Partie, total: number, plus: object = {}): string {
  joue(p, 'tirer', { armes: ['canon'], ...plus }, { pour: DORIAN });
  joue(p, 'tir_degats', { tir: dernierTir(p), total });
  return dernierTir(p);
}
/** A hit of « La Mante » on the players' ship, the damage said: 3d6 that pierces 10, so the whole of it. */
function encaisser(p: Partie, points: number): { tir: string; regle: string } {
  assert.equal(etat(p).courant, M);
  joue(p, 'regler_tour', { vaisseau: M, champ: 'pc', valeur: 20 });
  joue(p, 'tirer', { armes: ['lance-a-ions'] });
  const tir = dernierTir(p);
  joue(p, 'tir_degats', { tir, total: points });
  return { tir, regle: joue(p, 'regler', { tir, sur: H }) };
}

// ── the module, the birth

test('le module tient le contrat, et son schéma de vue est publié', () => {
  assert.deepEqual(verifierModuleSeance(espace as unknown as ModuleSeance), []);
  assert.ok(espace.schemaVue);
});

test('naissance : le vaisseau des joueurs est repris, celui qui a une fiche entre pour de bon, l\'autre pour le combat', () => {
  const p = prepare();
  const fil = p.etat<EtatFil>('fil');
  assert.deepEqual(Object.keys(etat(p).vx), [H, M, B]);
  assert.deepEqual([M, B].map((k) => fil.participants[k]!.portee), ['seance', 'episode']);
  assert.equal(etat(p).phase, 'preparation');
  assert.deepEqual(etat(p).vx[H]!.fuite, { [M]: 0, [B]: 0 });
  assert.deepEqual(navire(p, H).equipage.postes, { passerelle: ILSE, artillerie: DORIAN, ingenierie: TEO, comms: TEO, capitaine: MINA });
  assert.deepEqual(Object.keys(fil.episodes.choc!.alias).sort(), [B, H, M].sort());
  assert.deepEqual(schemaEtatEspace.parse(JSON.parse(JSON.stringify(etat(p)))), etat(p), 'l\'état passe par le JSON sans rien perdre');
});

test('naissance : les ajustements vont au vaisseau, une seconde coque de la même fiche est une copie, un vaisseau introuvable est signalé', () => {
  const p = prepare({ lignes: [
    { ...mante, pc: 6, initiative: 4 }, { ...mante, cle: 'mante-2' }, { cle: 'rien', source: { combat: 'inconnue' }, camp: 'ennemi' }, { cle: 'absent', source: { participant: 'vaisseau.parti' }, camp: 'allie' },
    { cle: 'epave', source: { libre: { v: 1, coque: { source: 'saisie', classe: 'chasseur', pv: 5, ca: 10, armure: 0, vitesse: 1, armes: [] }, equipage: { genre: 'pnj', pc: 2, competence: 0 } } }, nom: 'Une épave', camp: 'neutre', vue: 'silhouette' },
  ] });
  const noms = Object.fromEntries(Object.entries(p.etat<EtatFil>('fil').participants).map(([k, x]) => [k, x.nom]));
  assert.deepEqual([noms[M], noms['choc.mante-2'], noms['choc.epave']], ['La Mante', 'La Mante 2', 'Une épave']);
  assert.deepEqual([navire(p, M).source?.fiche, navire(p, 'choc.mante-2').source?.fiche], ['la-mante', null]);
  assert.equal(navire(p, M).ajustements.pc, 6);
  assert.deepEqual(etat(p).manques, { rien: 'combat_introuvable', absent: 'participant_absent' });
});

test('naissance : un vaisseau sans fiche mais attendu dans la séance est CE vaisseau ; une seconde ligne en fait un autre', () => {
  const p = prepare({ lignes: [heron, butor, { ...butor, cle: 'butor-2' }] }, 7, ['le-butor']);
  const fil = p.etat<EtatFil>('fil');
  const B1 = 'vaisseau.le-butor';
  assert.deepEqual(Object.keys(etat(p).vx), [H, B1, 'choc.butor-2']);
  assert.deepEqual(Object.values(fil.participants).filter((x) => x.genre === 'swn/vaisseau').map((x) => [x.nom, x.portee]), [['Le Héron', 'seance'], ['Le Butor', 'seance'], ['Le Butor 2', 'episode']]);
  p.jouer({ sorte: 'swn/vaisseau:pv', espace: `entite:${B1}`, donnees: { delta: -3 } } as never);
  assert.equal(navire(p, B1).coque.pv, navire(p, 'choc.butor-2').coque.pv - 3, 'une seule coque : celle que la séance montrait déjà');
});

test('naissance : ce qu\'une rencontre ajustait ne suit pas le vaisseau dans la suivante', () => {
  const p = prepare({ lignes: [{ ...heron, initiative: 9 }, mante] });
  assert.equal(navire(p, H).ajustements.initiative, 9);
  p.jouer(p.socle('episode_creer', { cle: 'autre', module: MODULE_ESPACE, titre: 'Autre choc' }));
  p.jouer({ sorte: `${MODULE_ESPACE}:composer`, espace: 'episode:autre', donnees: { ajouter: { source: { participant: H }, camp: 'joueurs' } } });
  assert.equal(navire(p, H).ajustements.initiative, undefined);
  assert.equal(navire(p, H).equipage.postes.passerelle, ILSE, 'l\'équipage reste à bord');
});

test('un combat improvisé part vide ; un vaisseau s\'ajoute, se retire, et un doublon est refusé', () => {
  const p = prepare();
  const o = (nom: string, donnees: object) => ({ sorte: `${MODULE_ESPACE}:${nom}`, espace: 'episode:libre', donnees });
  p.jouer(p.socle('episode_creer', { cle: 'libre', module: MODULE_ESPACE, titre: 'À l’improviste' }));
  assert.deepEqual(p.etat<EtatEspace>('episode:libre').vx, {});
  p.jouer(o('composer', { ajouter: { source: { participant: H }, camp: 'joueurs' } }));
  const ajout = p.jouer(o('composer', { ajouter: { cle: 'guepe', source: { combat: 'la-guepe' }, camp: 'ennemi' } }));
  assert.equal(entree(p, ajout).annulable, 'dernier');
  assert.deepEqual(Object.keys(p.etat<EtatEspace>('episode:libre').vx), [H, 'libre.guepe']);
  assert.deepEqual(p.etat<EtatEspace>('episode:libre').vx[H]!.fuite, { 'libre.guepe': 0 });
  assert.equal(p.etat<EtatFil>('fil').participants['libre.guepe']!.nom, 'La Guêpe');
  assert.equal(p.refus(o('composer', { ajouter: { source: { participant: H }, camp: 'joueurs' } })), 'deja_engage');
  assert.equal(p.refus(o('composer', {})), 'rien_a_faire');
  p.jouer(o('composer', { retirer: 'libre.guepe' }));
  assert.deepEqual(Object.keys(p.etat<EtatEspace>('episode:libre').vx), [H]);
});

// ── the order

test('initiative : 1d8 et le meilleur d\'INT ou DEX du pilote, l\'équipage du PNJ dans son ensemble, jamais moins de 1', () => {
  const p = prepare();
  const id = joue(p, 'debuter', {}, {}, [4, 8], [4, 8], [1, 8]);
  assert.deepEqual([etat(p).vx[H]!.init, etat(p).vx[M]!.init, etat(p).vx[B]!.init], [5, 5, 1]);
  assert.deepEqual([etat(p).phase, etat(p).round, etat(p).pas, etat(p).courant], ['cours', 1, 1, H], 'à égalité, les joueurs passent devant');
  assert.equal(entree(p, id).ou?.repere, 'debut');
  assert.equal(etat(p).vx[H]!.pc, 3, 'cinq, moins quatre à un poste, plus deux du capitaine stellaire');
  assert.equal(p.refus(cmd('debuter')), 'deja_commence');
});

test('trois à un poste dont le capitaine stellaire : 4 PC', () => {
  const p = prepare({ lignes: [{ ...heron, equipiers: [EQUIPAGE[0], EQUIPAGE[1], EQUIPAGE[3]] }, mante] });
  joue(p, 'debuter', {}, {}, [8, 8], [1, 8]);
  assert.equal(etat(p).vx[H]!.pc, 4);
});

test('l\'égalité entre adversaires se départage, et ne vaut plus dès que l\'initiative change', () => {
  const p = prepare();
  for (const v of [M, B]) joue(p, 'initiative', { vaisseau: v }, {}, [v === M ? 4 : 5, 8]);
  assert.deepEqual([etat(p).vx[M]!.init, etat(p).vx[B]!.init], [5, 5]);
  joue(p, 'departager', { init: 5 }, {}, [3, 8], [3, 8], [2, 8], [6, 8]);
  assert.deepEqual([etat(p).egal[B]!.rang, etat(p).egal[M]!.rang], [0, 1], 'une nouvelle égalité se relance');
  joue(p, 'debuter', {}, {}, [8, 8]);
  suivant(p);
  assert.equal(etat(p).courant, B);
  assert.equal(p.refus(cmd('departager', { init: 5, ordre: [M] })), 'donnees_invalides');
  assert.equal(p.refus(cmd('departager', { init: 5, ordre: [M, H] })), 'ordre_incomplet');
  joue(p, 'departager', { init: 5, ordre: [M, B] });
  joue(p, 'regler_tour', { vaisseau: M, champ: 'initiative', valeur: 4 });
  joue(p, 'regler_tour', { vaisseau: B, champ: 'initiative', valeur: 4 });
  assert.equal(p.refus(cmd('departager', { init: 5 })), 'pas_d_egalite');
});

test('l\'ordre est fixe de round en round, un tour appuyé deux fois n\'en passe qu\'un, et un vaisseau à 0 PV est sauté', () => {
  const p = commence();
  const vus = [H];
  for (let i = 0; i < 5; i += 1) { suivant(p); vus.push(etat(p).courant!); }
  assert.deepEqual(vus, [H, M, B, H, M, B]);
  assert.equal(etat(p).round, 2);
  assert.equal(p.refus(cmd('suivant', { depuis_pas: etat(p).pas - 1 })), 'tour_perime');
  p.jouer({ sorte: 'swn/vaisseau:pv', espace: `entite:${H}`, donnees: { delta: -30 } });
  suivant(p);
  assert.deepEqual([etat(p).courant, etat(p).round], [M, 3]);
});

test('une présence comptée en tours : après le dernier, il sort', () => {
  const p = commence({ lignes: [heron, mante, { ...butor, duree: 2 }] });
  suivant(p); suivant(p);
  assert.equal(etat(p).courant, B);
  suivant(p);
  assert.deepEqual([etat(p).vx[B]!.duree, etat(p).vx[B]!.sorti], [1, null]);
  suivant(p); suivant(p);
  const id = suivant(p);
  assert.equal(etat(p).vx[B]!.sorti, 'duree');
  assert.deepEqual(filles(p, id).map((f) => f.sorte), ['swn/espace:sortir']);
  p.annuler(id);
  assert.deepEqual([etat(p).vx[B]!.sorti, etat(p).courant], [null, B]);
});

// ── the actions

test('une action de poste : les PC, qui agit, le total dit, et l\'effet au niveau de la compétence', () => {
  const p = commence();
  const id = p.jouer(cmd('agir', { action: 'evasives' }, { pour: ILSE }));
  const [nom, j] = jetDe(p, 'evasives');
  assert.deepEqual([j.bonus, j.niveau, j.difficulte, j.par], [2, 1, 9, ILSE]);
  assert.deepEqual([etat(p).vx[H]!.pc, etat(p).vx[H]!.qui], [18, { [ILSE]: 'passerelle' }]);
  assert.equal(entree(p, id).jets![0]!.des, null, 'les joueurs lancent eux-mêmes');
  const total = joue(p, 'total', { jet: nom, total: 9 });
  assert.equal(etat(p).jets[nom]!.res, 'fait');
  assert.equal(etat(p).vx[H]!.effets[nom]!.ca, 1);
  assert.equal(p.refus(cmd('agir', { action: 'evasives' })), 'deja_fait');
  assert.equal(p.refus(cmd('total', { jet: nom, total: 5 })), 'jet_regle');
  const conclusion = filles(p, total)[0]!;
  p.jouer(cmd('trancher', { jet: nom, res: 'rate' }, { remplace: conclusion.id }));
  assert.deepEqual([etat(p).jets[nom]!.res, etat(p).vx[H]!.effets], ['rate', {}], 'le MJ change la conclusion');
  p.annuler(id);
  assert.deepEqual([etat(p).jets, etat(p).vx[H]!.pc, etat(p).vx[H]!.faites], [{}, 20, []], 'annuler l\'action défait tout ce qui la suivait');
});

test('un membre agit à un seul poste par tour, seul le titulaire agit, et un niveau 0 est sans effet', () => {
  const p = commence();
  assert.equal(p.refus(cmd('agir', { action: 'booster' }, { pour: ILSE })), 'pas_a_ce_poste');
  joue(p, 'agir', { action: 'booster' }, { pour: TEO });
  assert.equal(p.refus(cmd('agir', { action: 'fantome' }, { pour: TEO })), 'deja_agi');
  joue(p, 'agir', { action: 'reparations' }, { pour: TEO });
  assert.equal(p.refus(cmd('agir', { action: 'booster', poste: 'passerelle' })), 'mauvais_poste');
  joue(p, 'devoir', {}, { pour: ILSE });
  assert.equal(p.refus(cmd('agir', { action: 'evasives' }, { pour: ILSE })), 'deja_agi');
  const q = commence({ lignes: [{ ...heron, equipiers: [{ participant: NOE, postes: ['passerelle', 'artillerie'] }] }, mante] });
  assert.equal(q.refus(cmd('agir', { action: 'evasives' })), 'sans_effet');
  joue(q, 'tirer', { armes: ['canon'] });
  assert.equal(tirs(q)[0]![1].bonus, -2, 'sans formation au tir : −2');
  joue(q, 'regler_tour', { vaisseau: H, champ: 'pc', valeur: 1 });
  assert.equal(q.refus(cmd('tirer', { armes: ['canon'] })), 'pc_insuffisants');
});

test('contrôle des dégâts : 7, puis 8, puis 9, et trois PV par niveau pour une frégate', () => {
  const p = commence();
  p.jouer({ sorte: 'swn/vaisseau:pv', espace: `entite:${H}`, donnees: { delta: -20 } });
  for (const seuil of [7, 8, 9]) {
    joue(p, 'agir', { action: 'controle' }, { pour: TEO });
    const [nom, j] = jetDe(p, 'controle');
    assert.equal(j.difficulte, seuil);
    joue(p, 'total', { jet: nom, total: seuil === 7 ? 7 : 6 });
  }
  assert.equal(pv(p, H), 16);
  suivant(p); suivant(p); suivant(p);
  assert.equal(etat(p).vx[H]!.controles, 3, 'les essais comptent pour tout le combat');
});

test('soutenir un poste : la prochaine action qui coûte y coûte 2 de moins, une fois', () => {
  const p = commence();
  joue(p, 'soutenir', { poste: 'artillerie' }, { pour: MINA });
  joue(p, 'tirer', { armes: ['canon'], vise: true }, { pour: DORIAN });
  assert.deepEqual([etat(p).vx[H]!.pc, etat(p).vx[H]!.soutien], [19, null]);
  joue(p, 'tirer', { armes: ['canon'] }, { pour: DORIAN });
  assert.equal(etat(p).vx[H]!.pc, 17);
  assert.equal(p.refus(cmd('soutenir', { poste: 'comms' }, { pour: MINA })), 'deja_fait');
});

test('dans la fournaise : 1 PC et le niveau de commandement, contre la crise des blessés', () => {
  const p = commence();
  joue(p, 'agir', { action: 'fournaise' }, { pour: MINA });
  assert.equal(etat(p).vx[H]!.pc, 22);
  assert.deepEqual(Object.values(etat(p).vx[H]!.crises).map((c) => c.k), [3]);
});

test('faire son devoir, se dépasser : 1 PC, ou le niveau et 1, et −1 si c\'est raté', () => {
  const p = commence();
  joue(p, 'devoir', {}, { pour: MINA });
  assert.equal(etat(p).vx[H]!.pc, 21);
  assert.equal(p.refus(cmd('devoir')), 'membre_requis');
  joue(p, 'depasser', {}, { pour: TEO });
  let [nom, j] = jetDe(p, 'depasser');
  assert.deepEqual([j.competence, j.attribut, j.bonus, j.niveau, j.difficulte], ['reparation', 'INT', 3, 2, 9], 'sa meilleure compétence, sinon celle qu\'on dit');
  joue(p, 'total', { jet: nom, total: 12 });
  assert.equal(etat(p).vx[H]!.pc, 24);
  joue(p, 'depasser', { competence: 'tir', attribut: 'FOR' }, { pour: DORIAN });
  [nom, j] = jetDe(p, 'depasser');
  assert.equal(j.bonus, 1);
  joue(p, 'jet_regler', { jet: nom, attribut: 'DEX' });
  assert.equal(etat(p).jets[nom]!.bonus, 2);
  joue(p, 'total', { jet: nom, total: 4 });
  assert.equal(etat(p).vx[H]!.pc, 23);
  assert.equal(p.refus(cmd('depasser', { competence: 'cuisine' }, { pour: ILSE })), 'valeur_inconnue');
});

test('surcharge : le total de l\'adversaire est lancé par l\'app, l\'égalité est au MJ, et le tour suivant commence avec moins', () => {
  const p = commence();
  joue(p, 'agir', { action: 'surcharge', contre: M }, { pour: TEO }, [2, 6], [3, 6]);
  const [nom, j] = jetDe(p, 'surcharge');
  assert.deepEqual([j.contre!.de, j.contre!.bonus, j.bonus], [5, 2, 2]);
  joue(p, 'total', { jet: nom, total: 7 });
  assert.equal(etat(p).jets[nom]!.res, null);
  joue(p, 'trancher', { jet: nom, res: 'fait' });
  assert.equal(etat(p).vx[M]!.malus, 1);
  suivant(p);
  assert.deepEqual([etat(p).vx[M]!.pc, etat(p).vx[M]!.malus], [3, 0]);
});

test('contre-mesures : le bonus se voit à côté du tir, il n\'est jamais dedans, et finit avec le tour', () => {
  const p = commence();
  joue(p, 'agir', { action: 'contremesures' }, { pour: TEO });
  const [nom] = jetDe(p, 'contremesures');
  joue(p, 'total', { jet: nom, total: 12 });
  assert.equal(etat(p).jets[nom]!.res, null, 'il manque l\'adversaire');
  assert.equal(p.refus(cmd('trancher', { jet: nom, res: 'fait' })), 'cible_requise');
  joue(p, 'jet_regler', { jet: nom, contre: M }, {}, [1, 6], [1, 6]);
  assert.deepEqual([etat(p).jets[nom]!.res, etat(p).vx[H]!.contre], ['fait', { [M]: 2 }]);
  joue(p, 'tirer', { armes: ['canon'] }, { pour: DORIAN });
  assert.equal(etat(p).tirs[dernierTir(p)]!.bonus, 2, 'attaque 0, tir 1, DEX 1');
  suivant(p); suivant(p); suivant(p);
  assert.deepEqual(etat(p).vx[H]!.contre, {});
});

test('réparations d\'urgence : seul un système désactivé revient ; à plusieurs, on choisit ; un rang de moteur à la fois', () => {
  const p = commence();
  const systeme = (donnees: object) => p.jouer({ sorte: 'swn/vaisseau:systeme', espace: `entite:${H}`, donnees });
  systeme({ id: 'canon', etat: 'desactive' }); systeme({ id: 'batterie', etat: 'detruit' });
  joue(p, 'agir', { action: 'reparations' }, { pour: TEO });
  joue(p, 'total', { jet: jetDe(p, 'reparations')[0], total: 8 });
  assert.deepEqual([navire(p, H).systemes.canon!.etat, navire(p, H).systemes.batterie!.etat], ['sain', 'detruit']);
  systeme({ id: 'moteurs', rang: 0 }); systeme({ id: 'baie/soin', etat: 'desactive' });
  joue(p, 'agir', { action: 'reparations' }, { pour: TEO });
  const [nom] = jetDe(p, 'reparations');
  joue(p, 'total', { jet: nom, total: 8 });
  assert.equal(etat(p).jets[nom]!.res, null);
  assert.equal(p.refus(cmd('trancher', { jet: nom, res: 'fait' })), 'systeme_requis');
  joue(p, 'trancher', { jet: nom, res: 'fait', systeme: 'moteurs' });
  assert.equal(navire(p, H).moteurs!.rang, 1);
  joue(p, 'agir', { action: 'reparations' }, { pour: TEO });
  joue(p, 'trancher', { jet: jetDe(p, 'reparations')[0], res: 'fait', systeme: 'baie/soin' });
  assert.equal(navire(p, H).systemes['baie/soin']!.etat, 'sain', 'une clé à barre oblique s\'écrit bien');
});

test('moteurs détruits, bloqués, ciblage désaligné : les actions fermées disent pourquoi', () => {
  const p = commence();
  p.jouer({ sorte: 'swn/vaisseau:systeme', espace: `entite:${H}`, donnees: { id: 'moteurs', rang: -1 } });
  assert.equal(p.refus(cmd('agir', { action: 'evasives' })), 'moteurs_detruits');
  p.jouer({ sorte: 'swn/vaisseau:systeme', espace: `entite:${H}`, donnees: { id: 'moteurs', rang: 2 } });
  joue(p, 'crise', { vaisseau: H, crise: 4 });
  assert.equal(p.refus(cmd('agir', { action: 'evasives' })), 'blocage_moteur');
  joue(p, 'crise', { vaisseau: H, crise: 9 });
  assert.equal(p.refus(cmd('tirer', { armes: ['canon'] })), 'ciblage_desaligne');
  assert.equal(p.refus(cmd('agir', { action: 'poursuivre' })), 'blocage_moteur');
});

// ── to flee

test('fuir : un jet contre tous, le MJ valide pour les joueurs ; trois d\'avance sur un seul ne suffit pas', () => {
  const p = commence();
  joue(p, 'fuite_regler', { a: H, b: M, n: 3 });
  assert.equal(etat(p).vx[H]!.sorti, null);
  joue(p, 'fuite_regler', { a: H, b: M, n: 2 });
  joue(p, 'fuite_regler', { a: H, b: B, n: 2 });
  joue(p, 'agir', { action: 'fuir' }, { pour: ILSE }, [1, 6], [1, 6], [6, 6], [6, 6]);
  const [nom, j] = jetDe(p, 'fuir');
  assert.deepEqual([j.bonus, j.vs![M]!.bonus, j.vs![B]!.bonus], [5, 5, 6], 'la vitesse compte des deux côtés');
  joue(p, 'total', { jet: nom, total: 12 });
  assert.deepEqual([etat(p).jets[nom]!.vs![M]!.ok, etat(p).jets[nom]!.vs![B]!.ok, etat(p).jets[nom]!.res], [true, false, null]);
  joue(p, 'cocher', { jet: nom, contre: B, res: true });
  assert.equal(p.refus(cmd('trancher', { jet: nom, res: 'fait' })), 'jet_contre_tous');
  const id = joue(p, 'valider', { jet: nom });
  assert.deepEqual([etat(p).vx[H]!.fuite, etat(p).vx[H]!.sorti], [{ [M]: 3, [B]: 3 }, 'fuite']);
  p.annuler(id);
  assert.deepEqual([etat(p).vx[H]!.fuite, etat(p).vx[H]!.sorti, etat(p).jets[nom]!.res], [{ [M]: 2, [B]: 2 }, null, null]);
});

test('poursuivre : personne ne fuit, rien à faire ; sinon le point d\'avance revient, et l\'équipage d\'un PNJ se conclut seul', () => {
  const p = commence();
  assert.equal(p.refus(cmd('agir', { action: 'poursuivre' }, { pour: ILSE })), 'personne_ne_fuit');
  joue(p, 'fuite_regler', { a: H, b: M, n: 1 });
  suivant(p);
  joue(p, 'agir', { action: 'poursuivre' }, {}, [6, 6], [6, 6]);
  const [nom, j] = jetDe(p, 'poursuivre');
  assert.deepEqual([j.de, j.vs![H]!.de], [12, null], 'l\'app lance pour le PNJ, pas pour les joueurs');
  joue(p, 'total_contre', { jet: nom, contre: H, total: 8 });
  assert.deepEqual([etat(p).jets[nom]!.res, etat(p).vx[H]!.fuite[M]], ['fait', 0]);
});

// ── the shots

test('les dégâts : visé, la moitié au supérieur avant l\'armure ; ce que l\'arme perce n\'ajoute jamais rien', () => {
  assert.equal(degats(7, 0, 5, false), 2);
  assert.equal(degats(16, 0, 5, true), 3);
  assert.equal(degats(15, 10, 15, false), 10);
  assert.equal(degats(7, 0, 0, true), 4);
  assert.equal(degats(3, 0, 5, false), 0);
  assert.equal(degats(6, 20, 5, false), 6);
});

test('un tir des joueurs : dés dits, dégâts appliqués après l\'armure, jamais jugé contre la CA', () => {
  const p = commence();
  joue(p, 'tirer', { armes: ['canon'] }, { pour: DORIAN });
  const tir = dernierTir(p);
  joue(p, 'tir_total', { tir, total: 3 });
  assert.equal(etat(p).tirs[tir]!.regle, null, 'l\'app ne dit pas si c\'est touché');
  assert.equal(p.refus(cmd('regler', { tir, sur: B })), 'degats_requis');
  joue(p, 'tir_degats', { tir, total: 8 });
  const id = joue(p, 'regler', { tir, sur: B });
  assert.equal(pv(p, B), 4, 'l\'armure de 2 est percée');
  assert.deepEqual(entree(p, id).mesures, [{ nom: 'swn.vaisseau.coque_perdue', valeur: 8, sujet: DORIAN, cible: B, ecart: 0 }]);
  assert.equal(p.refus(cmd('regler', { tir, sur: M })), 'tir_regle');
  p.jouer(cmd('regler', { tir, sur: M }, { remplace: id }));
  assert.deepEqual([pv(p, B), pv(p, M)], [12, 17], 'changer de cible rend le coup à la première');
  p.jouer(cmd('regler', { tir, rate: true }, { remplace: Object.values(p.seance.journal).flatMap((l) => ('illisible' in l || l.entree.sorte !== 'swn/espace:regler' ? [] : [l.entree.id])).at(-1)! }));
  assert.equal(pv(p, M), 25);
});

test('un tir visé : −4 pour toucher, la moitié, et le système choisi descend d\'un cran', () => {
  const p = commence();
  const tir = tirer(p, 9, { vise: true });
  assert.equal(etat(p).tirs[tir]!.bonus, -2);
  assert.equal(p.refus(cmd('regler', { tir, sur: M })), 'systeme_requis');
  joue(p, 'regler', { tir, sur: M, systeme: 'brouilleur' });
  assert.deepEqual([pv(p, M), navire(p, M).systemes.brouilleur!.etat], [20, 'desactive'], 'neuf donne cinq, et l\'armure est percée');
  const deux = tirer(p, 9, { vise: true });
  joue(p, 'viser', { tir: deux, systeme: 'brouilleur' });
  joue(p, 'regler', { tir: deux, sur: M });
  assert.equal(navire(p, M).systemes.brouilleur!.etat, 'detruit');
});

test('les moteurs visés : un rang de moins à chaque coup, désactivés, puis détruits', () => {
  const p = commence(undefined, M);
  for (const rang of [1, 0, -1]) {
    joue(p, 'regler_tour', { vaisseau: M, champ: 'pc', valeur: 20 });
    joue(p, 'tirer', { armes: ['lance-a-ions'], vise: true });
    const tir = dernierTir(p);
    joue(p, 'tir_degats', { tir, total: 2 });
    joue(p, 'regler', { tir, sur: H, systeme: 'moteurs' });
    assert.equal(navire(p, H).moteurs!.rang, rang);
  }
  assert.equal(p.refus(cmd('regler', { tir: dernierTir(p), sur: H })), 'tir_regle');
});

test('un vaisseau de PNJ tire : l\'app lance le toucher et les dégâts, le MJ règle', () => {
  const p = commence(undefined, M);
  const id = joue(p, 'tirer', { armes: ['lance-a-ions'] }, {}, [13, 20], [2, 6], [3, 6], [4, 6]);
  const t = tirs(p)[0]![1];
  assert.deepEqual([t.naturel, t.toucher, t.degats], [13, 18, 9]);
  assert.deepEqual(entree(p, id).jets!.map((j) => j.formule), ['1d20+5', '3d6']);
  joue(p, 'regler', { tir: dernierTir(p), sur: H });
  assert.equal(pv(p, H), 21);
});

test('flak et peu maniable : contre un chasseur, le meilleur des deux jets, et −4 à côté du total', async () => {
  const { bonusContre, brutContre, Combat, toucherContre } = await import('./espace-regles.js');
  const p = commence();
  joue(p, 'tirer', { armes: ['batterie', 'obusier'] }, { pour: DORIAN });
  assert.equal(etat(p).vx[H]!.pc, 17, 'toutes les armes : un seul prix');
  const [[flak], [lourd]] = tirs(p) as [[string, TirEspace], [string, TirEspace]];
  joue(p, 'tir_total', { tir: flak, total: 11, flak: 17 });
  joue(p, 'tir_degats', { tir: flak, total: 3, flak: 7 });
  joue(p, 'tir_total', { tir: lourd, total: 15 });
  const m = new Combat(lecture(p.seance.etats, p.regles, MODULE_ESPACE), etat(p));
  const x = etat(p).tirs;
  assert.deepEqual([toucherContre(m, x[flak]!, B), toucherContre(m, x[flak]!, M), brutContre(m, x[flak]!, B), brutContre(m, x[flak]!, M)], [17, 11, 7, 3]);
  assert.deepEqual([bonusContre(m, x[lourd]!, B), bonusContre(m, x[lourd]!, M), toucherContre(m, x[lourd]!, B)], [-4, 0, 11]);
  assert.equal(p.refus(cmd('tirer', { armes: ['canon', 'batterie'], vise: true })), 'vise_une_arme');
  assert.equal(p.refus(cmd('esquive', { arme: 'canon', cible: M })), 'arme_ordinaire', 'aucune arme de vaisseau ne s’esquive');
  assert.equal(p.refus(cmd('tirer', { armes: ['laser'] })), 'arme_inconnue');
});

test('une arme à esquiver : le pilote visé lance, et l\'app applique', () => {
  const p = commence({ lignes: [heron, mante], installations: [tourelle] }, TOURELLE);
  assert.equal(p.refus(cmd('tirer', { armes: ['dard'] })), 'arme_a_esquiver');
  joue(p, 'esquive', { arme: 'dard', cible: H }, {}, [6, 6], [5, 6], [4, 6]);
  const [nom, j] = jetDe(p, 'esquive');
  assert.deepEqual([j.v, j.par, j.bonus, j.difficulte], [H, ILSE, 2, 9]);
  assert.equal('esquive' in etat(p).tirs[dernierTir(p)]!.arme, false, 'la difficulté est sur le jet du pilote');
  const id = joue(p, 'total', { jet: nom, total: 8 });
  assert.equal(pv(p, H), 20, 'quinze moins l\'armure de cinq');
  const reglement = filles(p, id)[0]!;
  assert.equal(reglement.sorte, 'swn/espace:regler');
  p.jouer(cmd('regler', { tir: dernierTir(p), rate: true }, { remplace: reglement.id }));
  assert.deepEqual([pv(p, H), etat(p).jets[nom]!.res], [30, 'fait']);
});

test('une arme à esquiver d’une installation alliée : le pilote du PNJ lance aussitôt, les dégâts concluent', () => {
  const p = commence({ lignes: [heron, mante], installations: [rampe] }, RAMPE);
  joue(p, 'esquive', { arme: 'missile', cible: M }, {}, [1, 6], [2, 6], [4, 6], [4, 6], [4, 6]);
  assert.deepEqual([pv(p, M), etat(p).tirs[dernierTir(p)]!.regle!.perdu], [18, 7]);
  joue(p, 'esquive', { arme: 'missile', cible: M }, {}, [6, 6], [2, 6]);
  assert.equal(etat(p).tirs[dernierTir(p)]!.regle!.sur, null);
});

test('une installation tire à son tour, sans PC ni coque, et l\'écran des joueurs ne la voit pas', () => {
  const p = commence({ lignes: [heron, mante], installations: [{ cle: 'tourelle', nom: 'Tourelle du quai', armes: [{ cle: 'tube', nom: 'Tube', degats: '2d6', bonus: 4 }] }] }, 'installation.tourelle');
  const T = 'installation.tourelle';
  joue(p, 'tirer', { armes: ['tube'] }, {}, [10, 20], [6, 6], [6, 6]);
  assert.deepEqual([tirs(p)[0]![1].toucher, tirs(p)[0]![1].degats, etat(p).vx[T]!.pc], [14, 12, 0]);
  joue(p, 'regler', { tir: dernierTir(p), sur: H });
  assert.equal(pv(p, H), 23);
  assert.equal(p.refus(cmd('agir', { installation: T, action: 'evasives' })), 'donnees_invalides');
  assert.equal(p.refus(cmd('agir', { action: 'controle' })), 'installation', 'à son tour non plus, elle n’a pas de postes');
  assert.equal(p.refus(cmd('agir', { action: 'evasives' })), 'sans_moteurs');
  suivant(p);
  const tir = tirer(p, 9);
  joue(p, 'regler', { tir, installation: T });
  assert.equal(etat(p).tirs[tir]!.regle!.perdu, 0, 'ce qu\'elle encaisse est au MJ');
  const vue = espace.vue(etat(p), lecture(p.seance.etats, p.regles, MODULE_ESPACE) as never) as VueEspace;
  assert.equal(vue.ordre.length, 2);
});

// ── the crises

test('une crise au lieu du coup : les PV reviennent, le système descend, une seconde est refusée ce round, tout s\'annule', () => {
  const p = commence(undefined, M);
  const { tir, regle } = encaisser(p, 8);
  assert.equal(pv(p, H), 22);
  const avant = structuredClone(p.seance.etats);
  // The systems still in place are, in order, the four weapons, the bay, the drive: the die says the second.
  const id = p.jouer(cmd('crise_a_la_place', { tir, sur: H }, { remplace: regle }), {}, dés(p, [8, 10], [2, 6]));
  assert.equal(pv(p, H), 30);
  assert.equal(Object.values(navire(p, H).systemes).filter((s) => s.etat === 'desactive').length + Number(navire(p, H).moteurs!.rang < 2), 1);
  assert.deepEqual([etat(p).tirs[tir]!.regle!.evite, etat(p).vx[H]!.acceptee_round], [{ perdu: 8, systeme: null }, 1]);
  const autre = encaisser(p, 5);
  assert.equal(p.refus(cmd('crise_a_la_place', { tir: autre.tir, sur: H }, { remplace: autre.regle })), 'crise_deja_acceptee');
  p.annuler(autre.regle); p.annuler(id);
  assert.deepEqual([pv(p, H), navire(p, H).systemes, etat(p).vx[H]!.crises], [22, (avant[`entite:${H}`]!.etat as EtatVaisseau).systemes, {}], 'l\'ancien règlement compte de nouveau');
});

test('échanger la crise rend le système ; « non, il encaisse » rend le coup et la limite', () => {
  const p = commence(undefined, M);
  const { tir, regle } = encaisser(p, 8);
  p.jouer(cmd('crise_a_la_place', { tir, sur: H, crise: 8 }, { remplace: regle }), {}, dés(p, [1, 6]));
  joue(p, 'echanger', { tir, crise: 2 });
  assert.ok(Object.values(navire(p, H).systemes).every((s) => s.etat === 'sain') && navire(p, H).moteurs!.rang === 2);
  assert.deepEqual(Object.values(etat(p).vx[H]!.crises).map((c) => [c.k, c.round, c.tir]), [[2, 1, tir]]);
  joue(p, 'sans_crise', { tir });
  assert.deepEqual([pv(p, H), etat(p).vx[H]!.crises, etat(p).vx[H]!.acceptee_round], [22, {}, 0]);
  assert.equal(p.refus(cmd('sans_crise', { tir })), 'sans_crise');
});

test('« Tenez bon ! » : hors limite, une fois par round ; dit avant son tour, il compte dans ce tour', () => {
  const p = commence(undefined, M);
  const un = encaisser(p, 6);
  p.jouer(cmd('crise_a_la_place', { tir: un.tir, sur: H, crise: 6, tenez_bon: true }, { remplace: un.regle }));
  assert.deepEqual([pv(p, H), etat(p).vx[H]!.acceptee_round, etat(p).vx[H]!.cap_engage], [30, 0, 1]);
  const deux = encaisser(p, 6);
  assert.equal(p.refus(cmd('crise_a_la_place', { tir: deux.tir, sur: H, tenez_bon: true }, { remplace: deux.regle })), 'deja_fait');
  p.jouer(cmd('crise_a_la_place', { tir: deux.tir, sur: H, crise: 6 }, { remplace: deux.regle }));
  suivant(p);
  assert.equal(etat(p).courant, H);
  assert.deepEqual([etat(p).vx[H]!.faites, etat(p).vx[H]!.qui], [['tenezbon'], { [MINA]: 'capitaine' }]);
  assert.equal(etat(p).vx[H]!.pc, 0, 'deux fois « Systèmes déréglés » : −4, jamais sous zéro');
  assert.equal(p.refus(cmd('devoir', {}, { pour: MINA })), 'deja_agi');
  suivant(p); suivant(p);
  assert.equal(etat(p).courant, M);
  const trois = encaisser(p, 6);
  p.jouer(cmd('crise_a_la_place', { tir: trois.tir, sur: H, crise: 2, tenez_bon: true }, { remplace: trois.regle }));
  assert.equal(etat(p).vx[H]!.cap_engage, 2, 'le round suivant, le capitaine le peut de nouveau avant son tour');
  joue(p, 'sans_crise', { tir: trois.tir });
  assert.deepEqual([etat(p).vx[H]!.cap_engage, etat(p).vx[H]!.faites, pv(p, H)], [0, [], 24]);
});

test('le vaisseau d\'un PNJ : une crise par combat, jamais « Tenez bon ! »', () => {
  const p = commence();
  const coup = (): { tir: string; regle: string } => { const tir = tirer(p, 6); return { tir, regle: joue(p, 'regler', { tir, sur: M }) }; };
  const un = coup();
  assert.equal(p.refus(cmd('crise_a_la_place', { tir: un.tir, sur: M, tenez_bon: true }, { remplace: un.regle })), 'sans_capitaine');
  p.jouer(cmd('crise_a_la_place', { tir: un.tir, sur: M, crise: 1 }, { remplace: un.regle }));
  suivant(p); suivant(p); suivant(p);
  joue(p, 'regler_tour', { vaisseau: H, champ: 'pc', valeur: 9 });
  const deux = coup();
  assert.equal(p.refus(cmd('crise_a_la_place', { tir: deux.tir, sur: M }, { remplace: deux.regle })), 'crise_deja_acceptee');
});

test('« Perte d\'armure » divise l\'armure par deux à l\'inférieur, à chaque fois', async () => {
  const { armure, Combat } = await import('./espace-regles.js');
  const p = commence();
  const lue = (): number => armure(new Combat(lecture(p.seance.etats, p.regles, MODULE_ESPACE), etat(p)), M);
  assert.equal(lue(), 5);
  joue(p, 'crise', { vaisseau: M, crise: 1 });
  assert.equal(lue(), 2);
  joue(p, 'crise', { vaisseau: M, crise: 1 });
  assert.equal(lue(), 1);
});

test('une brèche non réglée frappe à l\'entrée du troisième round, sans l\'armure ; elle peut mettre hors de combat', () => {
  const p = commence();
  const crise = joue(p, 'crise', { vaisseau: H, crise: 7 });
  for (let i = 0; i < 3; i += 1) suivant(p);
  assert.deepEqual([etat(p).round, pv(p, H)], [2, 30]);
  suivant(p); suivant(p);
  const id = suivant(p, [7, 10], [2, 10]);
  assert.deepEqual([etat(p).round, pv(p, H), etat(p).vx[H]!.crises], [3, 21, {}]);
  assert.deepEqual(filles(p, id).map((f) => f.sorte), ['swn/espace:crise_oter']);
  p.annuler(id);
  assert.deepEqual([etat(p).round, pv(p, H), Object.keys(etat(p).vx[H]!.crises)], [2, 30, entree(p, crise).cles]);
  p.jouer({ sorte: 'swn/vaisseau:pv', espace: `entite:${H}`, donnees: { delta: -25 } });
  suivant(p, [7, 10], [2, 10]);
  assert.deepEqual([pv(p, H), etat(p).courant, etat(p).round], [0, M, 3], 'un seul round passe, et le suivant joue');
});

test('gérer une crise : difficulté 10, que le MJ change ; réussi, elle s\'en va', () => {
  const p = commence();
  const id = joue(p, 'crise', { vaisseau: H, crise: 7 });
  const crise = entree(p, id).cles![0]!;
  joue(p, 'gerer', { crise }, { pour: TEO });
  const [nom, j] = jetDe(p, 'crise');
  assert.equal(j.difficulte, 10);
  joue(p, 'jet_regler', { jet: nom, difficulte: 12 });
  joue(p, 'total', { jet: nom, total: 12 });
  assert.deepEqual(etat(p).vx[H]!.crises, {});
  suivant(p);
  const m = entree(p, joue(p, 'crise', { vaisseau: M, crise: 5 })).cles![0]!;
  joue(p, 'gerer', { crise: m }, {}, [4, 6], [4, 6]);
  assert.deepEqual(etat(p).vx[M]!.crises, {}, 'un équipage de PNJ : l\'app lance avec sa compétence');
});

// ── the hand of the GM, the undos, a new start

test('annuler une action après que le vaisseau a rejoué ne rend rien au tour présent', () => {
  const p = commence();
  const id = p.jouer(cmd('agir', { action: 'booster' }, { pour: TEO }));
  suivant(p); suivant(p); suivant(p);
  const { pc } = etat(p).vx[H]!;
  p.annuler(id);
  assert.deepEqual([etat(p).vx[H]!.pc, etat(p).vx[H]!.faites], [pc, []]);
});

test('un total dit après la fin du tour n\'ajoute rien au tour suivant', () => {
  const p = commence();
  joue(p, 'agir', { action: 'evasives' }, { pour: ILSE });
  const [nom] = jetDe(p, 'evasives');
  suivant(p); suivant(p); suivant(p);
  joue(p, 'total', { jet: nom, total: 12 });
  assert.deepEqual([etat(p).jets[nom]!.res, etat(p).vx[H]!.effets], ['fait', {}]);
});

test('remettre le combat au départ : les adversaires retrouvent leur coque, pas le vaisseau des joueurs', () => {
  const p = commence();
  joue(p, 'regler', { tir: tirer(p, 10), sur: M });
  joue(p, 'regler', { tir: tirer(p, 10), sur: B });
  suivant(p);
  encaisser(p, 6);
  assert.deepEqual([pv(p, H), pv(p, M), pv(p, B)], [24, 15, 2]);
  const l = lecture(p.seance.etats, p.regles, MODULE_ESPACE);
  const espaces = espacesARemettre(l, E);
  assert.deepEqual(espaces, [E, `entite:${M}`, `entite:${B}`]);
  p.jouer(p.socle('remettre', { espaces, repere: 'debut' }));
  assert.deepEqual([pv(p, H), pv(p, M), pv(p, B), etat(p).phase, etat(p).tirs], [24, 25, 12, 'preparation', {}]);
});

test('les effets se retirent à la main, et un vaisseau sort ou revient', () => {
  const p = commence();
  joue(p, 'agir', { action: 'booster' }, { pour: TEO });
  joue(p, 'total', { jet: jetDe(p, 'booster')[0], total: 9 });
  joue(p, 'effet_oter', { vaisseau: H, effet: jetDe(p, 'booster')[0] });
  assert.deepEqual(etat(p).vx[H]!.effets, {});
  assert.equal(p.refus(cmd('effet_oter', { vaisseau: H })), 'rien_a_faire');
  joue(p, 'sortir', { vaisseau: M });
  assert.equal(etat(p).vx[M]!.sorti, 'mj');
  joue(p, 'sortir', { vaisseau: M, revient: true });
  assert.equal(p.refus(cmd('sortir', { vaisseau: M, revient: true })), 'rien_a_faire');
  joue(p, 'vue', { vaisseau: M, vue: 'silhouette' });
  assert.equal(etat(p).vx[M]!.vue, 'silhouette');
});

test('un vaisseau qui entre en cours de combat lance son initiative et prend sa place', () => {
  const p = commence();
  joue(p, 'composer', { ajouter: { cle: 'guepe', source: { combat: 'la-guepe' }, camp: 'ennemi' } }, {}, [8, 8]);
  assert.equal(etat(p).vx['choc.guepe']!.init, 8);
  assert.equal(etat(p).vx[M]!.fuite['choc.guepe'], 0);
  assert.equal(p.refus(cmd('composer', { retirer: H })), 'vaisseau_courant');
});

// ── the players

const JOUEUR = { compte: 2, role: 'joueur' as const, porte: 'ecran' as const, tenus: [ILSE] };
test('un joueur agit pour son personnage, au tour de son vaisseau, et ne règle rien', () => {
  const p = commence();
  const ordre = (nom: string, donnees: object, pour: string = ILSE) => ({ sorte: `${MODULE_ESPACE}:${nom}`, donnees, pour: p.pid(pour) });
  p.jouer(ordre('agir', { action: 'evasives' }), JOUEUR);
  const [nom] = jetDe(p, 'evasives');
  p.jouer(ordre('total', { jet: nom, total: 11 }), JOUEUR);
  assert.equal(etat(p).jets[nom]!.res, 'fait');
  for (const [n, d, pour] of [['agir', { action: 'booster' }, TEO], ['trancher', { jet: nom, res: 'rate' }, ILSE], ['regler_tour', { vaisseau: p.pid(H), champ: 'pc', valeur: 9 }, ILSE], ['tirer', { vaisseau: p.pid(M), armes: ['lance-a-ions'] }, ILSE]] as const) {
    assert.equal(p.refus(ordre(n, d, pour), JOUEUR), 'refuse', n);
  }
  suivant(p);
  assert.equal(p.refus(ordre('devoir', {}), JOUEUR), 'refuse', 'ce n\'est pas son tour');
});

test('l\'écran des joueurs : ni clé, ni chiffre, ni vaisseau caché, et la silhouette sous son nom d\'épisode', () => {
  const p = commence({ lignes: [heron, { ...mante, vue: 'silhouette' }, { ...butor, vue: 'cache' }] });
  const l = lecture(p.seance.etats, p.regles, MODULE_ESPACE);
  const vue = espace.vue(etat(p), l as never) as VueEspace;
  const { alias } = p.etat<EtatFil>('fil').episodes.choc!;
  assert.deepEqual(schemaVueEspace.parse(vue), {
    phase: 'cours', round: 1, tour: 0, a_suivre: false, ordre: [{ qui: p.pid(H), a_nous: true, sorti: false }, { qui: alias[M], a_nous: false, sorti: false }],
  });
  suivant(p); suivant(p);
  const cache = espace.vue(etat(p), lecture(p.seance.etats, p.regles, MODULE_ESPACE) as never) as VueEspace;
  assert.deepEqual([cache.tour, cache.a_suivre], [null, true]);
});

test('les parties publiques : qui touche qui, les PV pour ceux de la coque touchée seulement, jamais le jet d\'un adversaire', () => {
  const p = commence();
  const sur = joue(p, 'regler', { tir: tirer(p, 9), sur: M });
  assert.deepEqual(p.ligne(sur).public?.table?.donnees, { de: p.pid(H), sur: p.pid(M) });
  assert.equal(p.ligne(sur).public?.soi, undefined);
  suivant(p);
  const evasif = joue(p, 'agir', { action: 'evasives' }, {}, [6, 6], [6, 6]);
  assert.ok([entree(p, evasif), ...filles(p, evasif)].every((e) => p.ligne(e.id).public === null));
  const { regle } = encaisser(p, 6);
  const soi = p.ligne(regle).public!.soi!;
  assert.deepEqual(Object.keys(soi).sort(), [DORIAN, ILSE, MINA, TEO]);
  assert.deepEqual(soi[ILSE]!.donnees, { de: p.pid(M), sur: p.pid(H), points: 6, reste: 24, max: 30 });
});

test('ce que lit un équipier : son tour, ses PC, les totaux qu\'on attend de lui', () => {
  const p = commence();
  joue(p, 'agir', { action: 'evasives' }, { pour: ILSE });
  const lu = (): VueMembre[] | null => espace.vuePour!(etat(p), lecture(p.seance.etats, p.regles, MODULE_ESPACE) as never, [ILSE]) as VueMembre[] | null;
  assert.deepEqual(lu(), [{
    qui: p.pid(ILSE), vaisseau: p.pid(H), a_nous_de_jouer: true, pc: 18, a_agi: 'passerelle', jets: [{ jet: jetDe(p, 'evasives')[0], action: 'evasives', bonus: 2, difficulte: 9 }], tirs: [],
  }]);
  assert.equal(espace.vuePour!(etat(p), lecture(p.seance.etats, p.regles, MODULE_ESPACE) as never, [NOE]), null);
});

test('les propositions : un vaisseau saboté reste au hangar, un camp vide finit le combat ; jamais tout seul', () => {
  const p = prepare({ lignes: [heron, { ...mante, absent_si: 'sabotage' }] });
  const lu = (): Proposition[] => espace.propositions!(lecture(p.seance.etats, p.regles, MODULE_ESPACE) as never, E);
  assert.deepEqual(lu(), []);
  const etats = structuredClone(p.seance.etats);
  (etats.fil!.etat as EtatFil).compteurs.sabotage = { valeur: 1 } as never;
  const [une] = espace.propositions!(lecture(etats, p.regles, MODULE_ESPACE) as never, E);
  assert.deepEqual([une!.cle, une!.commande.donnees], [`absent.${M}`, { retirer: M }]);
  p.jouer(une!.commande);
  assert.deepEqual(Object.keys(etat(p).vx), [H]);
  joue(p, 'debuter');
  const [fin] = lu();
  p.jouer(fin!.commande);
  assert.equal(p.etat<EtatFil>('fil').episodes.choc!.statut, 'fini');
});

// ── the invariants

/** Every command whose data a random game may make, on whatever the state holds. */
function auHasard(p: Partie, tirage: () => number): object {
  const un = <T>(l: readonly T[]): T | undefined => l[Math.floor(tirage() * l.length)];
  const e = etat(p);
  const vx = Object.keys(e.vx);
  const [jet, tir, v, w] = [un(Object.keys(e.jets)), un(Object.keys(e.tirs)), un(vx)!, un(vx)!];
  const total = 2 + Math.floor(tirage() * 14);
  const membre = un([ILSE, DORIAN, TEO, MINA]);
  const jets = jet === undefined ? [] : [cmd('total', { jet, total }), cmd('lancer', { jet }), cmd('effacer_total', { jet }), cmd('valider', { jet }), cmd('cocher', { jet, contre: w, res: true }), cmd('trancher', { jet, res: un(['fait', 'rate']) }), cmd('jet_regler', { jet, contre: w })];
  const lesTirs = tir === undefined ? [] : [
    cmd('tir_degats', { tir, total }), cmd('regler', { tir, sur: w }), cmd('regler', { tir, rate: true }), cmd('crise_a_la_place', { tir, sur: w }), cmd('echanger', { tir }), cmd('sans_crise', { tir }), cmd('tir_lancer', { tir }), cmd('viser', { tir, systeme: null }),
  ];
  return un([
    cmd('suivant', { depuis_pas: e.pas }), cmd('agir', { action: un(['evasives', 'fuir', 'poursuivre', 'booster', 'controle', 'reparations', 'surcharge', 'contremesures', 'fantome', 'fournaise']), contre: undefined }),
    cmd('agir', { action: un(['surcharge', 'contremesures']), contre: w }), cmd('tirer', { armes: [un(['canon', 'batterie', 'obusier', 'lance-a-ions', 'canon-leger'])] }), cmd('tirer', { armes: ['canon'], vise: true }),
    cmd('esquive', { arme: 'missile', cible: w }), cmd('crise', { vaisseau: v }), cmd('devoir', {}, { pour: membre }), cmd('depasser', {}, { pour: membre }), cmd('soutenir', { poste: 'artillerie' }),
    cmd('regler_tour', { vaisseau: v, champ: 'pc', valeur: 12 }), cmd('vue', { vaisseau: v, vue: un(['portrait', 'cache', 'silhouette']) }), cmd('initiative', { vaisseau: v }), cmd('effet_oter', { vaisseau: v, malus: true }),
    cmd('fuite_regler', { a: v, b: w, n: Math.floor(tirage() * 4) }), cmd('sortir', { vaisseau: v, revient: true }), { sorte: 'swn/vaisseau:pv', espace: `entite:${v}`, donnees: { delta: 6 } }, ...jets, ...lesTirs, ...jets, ...lesTirs,
  ])!;
}
/** With an installation: a weapon to dodge is only one of its own. */
const AU_HASARD: Donnees = { lignes: [heron, mante, butor], installations: [rampe] };
test('au hasard : les bornes tiennent, un refus ne change rien, annuler en remontant rend l\'état d\'avant, et rejouer donne le même combat', () => {
  const jouer = (graine: number): { p: Partie; jouees: string[]; avant: Record<string, unknown>[] } => {
    const p = commence(AU_HASARD);
    const autre = new Partie(p.regles, graine).hasard;
    const jouees: string[] = [];
    const avant: Record<string, unknown>[] = [];
    for (let i = 0; i < 400; i += 1) {
      const etats = structuredClone(p.seance.etats);
      const r = p.essayer(JSON.parse(JSON.stringify(auHasard(p, () => autre.reel()))) as object);
      if ('refus' in r) { assert.deepEqual(p.seance.etats, etats); continue; }
      jouees.push(r.lignes[0]!.entree.id); avant.push(etats);
      for (const cle of Object.keys(etat(p).vx).filter((k) => k !== RAMPE)) {
        const [x, n] = [etat(p).vx[cle]!, navire(p, cle)];
        assert.ok(n.coque.pv >= 0 && n.coque.pv <= n.derive.pv_max && x.pc >= 0 && Object.values(x.fuite).every((f) => f >= 0 && f <= 3));
      }
      assert.ok(espace.valider(etat(p), CONTEXTE as never) && 'etat' in espace.valider(etat(p), CONTEXTE as never));
    }
    return { p, jouees, avant };
  };
  for (const graine of [1, 2, 3, 4]) {
    const { p, jouees, avant } = jouer(graine);
    assert.ok(jouees.length > 60, `${jouees.length} commandes jouées`);
    assert.deepEqual(jouer(graine).p.seance.etats, p.seance.etats);
    const etats = (x: Record<string, unknown>) => Object.fromEntries(Object.entries(x).map(([k, d]) => [k, (d as { etat: unknown }).etat]));
    for (let i = jouees.length - 1; i >= Math.max(0, jouees.length - 25); i -= 1) {
      p.annuler(jouees[i]!);
      assert.deepEqual(etats(p.seance.etats), etats(avant[i]!), `annuler ${JSON.stringify(entree(p, jouees[i]!).sorte)}`);
    }
  }
});

test('chaque phrase du journal se dit en français, sans clé ni « undefined »', () => {
  const dites = new Set<string>();
  for (const [graine, donnees] of [[11], [12], [13], [14, AU_HASARD]] as [number, Donnees?][]) {
    const p = commence(donnees);
    const autre = new Partie(p.regles, graine).hasard;
    for (let i = 0; i < 900; i += 1) p.essayer(JSON.parse(JSON.stringify(auHasard(p, () => autre.reel()))) as object);
    const noms = Object.fromEntries(Object.entries(p.etat<EtatFil>('fil').participants).map(([k, x]) => [k, x.nom]));
    for (const l of p.seance.journal) {
      if ('illisible' in l || !l.entree.sorte.startsWith(MODULE_ESPACE)) continue;
      dites.add(l.entree.dit!.modele.slice('swn.espace.'.length));
      const phrase = espace.dire(l.entree.dit!, noms);
      assert.doesNotMatch(phrase, /undefined|null|NaN|changé\.|pj\.|vaisseau\.|\bchoc\b|Un vaisseau/, `${l.entree.sorte} : ${phrase}`);
    }
  }
  // What a random game does not reach is played by hand in the test that follows.
  const ecrites = [...readFileSync('src/outils/swn/seance/espace.ts', 'utf8').matchAll(/^ {4}case '([a-z_]+)': (?:return|\{)/gm)].map((m) => m[1]!);
  assert.deepEqual(ecrites.filter((m) => !dites.has(m)).sort(), ['a_finir', 'a_retirer', 'crise_otee', 'departage', 'entre', 'esquive_tranchee', 'retire']);
});

test('les phrases que le hasard n\'atteint pas', () => {
  const p = prepare();
  const dit = (id: string): string => espace.dire(entree(p, id).dit!, Object.fromEntries(Object.entries(p.etat<EtatFil>('fil').participants).map(([k, x]) => [k, x.nom])));
  assert.equal(dit(joue(p, 'composer', { ajouter: { cle: 'guepe', source: { combat: 'la-guepe' }, camp: 'ennemi' } })), 'La Guêpe entre dans le combat.');
  assert.equal(dit(joue(p, 'composer', { retirer: 'choc.guepe' })), 'La Guêpe n’est plus dans ce combat.');
  for (const v of [M, B]) joue(p, 'regler_tour', { vaisseau: v, champ: 'initiative', valeur: 3 });
  assert.equal(dit(joue(p, 'departager', { init: 3, ordre: [B, M] })), 'Égalité départagée : Le Butor, puis La Mante.');
  assert.equal(dit(joue(p, 'debuter', {}, {}, [8, 8])), 'Le combat spatial commence, round 1 : Le Héron joue en premier.');
  joue(p, 'regler_tour', { vaisseau: H, champ: 'pc', valeur: 9 });
  joue(p, 'agir', { action: 'fuir' }, { pour: ILSE });
  assert.equal(dit(joue(p, 'cocher', { jet: jetDe(p, 'fuir')[0], contre: B, res: true })), 'Le Héron : fuite, Le Butor est battu.');
  const crise = entree(p, joue(p, 'crise', { vaisseau: H, crise: 7 })).cles![0]!;
  assert.equal(dit(joue(p, 'crise_oter', { vaisseau: H, crise })), 'Le Héron : « Brèche de coque » n’est plus là.');
  const q = commence({ lignes: [heron, mante], installations: [tourelle] }, TOURELLE);
  joue(q, 'esquive', { arme: 'dard', cible: H });
  const [nom] = jetDe(q, 'esquive');
  joue(q, 'total', { jet: nom, total: 4 });
  assert.equal(q.refus(cmd('trancher', { jet: nom, res: 'fait' })), 'jet_regle');
  joue(q, 'esquive', { arme: 'dard', cible: H });
  const id = joue(q, 'trancher', { jet: jetDe(q, 'esquive')[0], res: 'fait' });
  assert.equal(espace.dire(entree(q, id).dit!, { [H]: 'Le Héron' }), 'Le Héron : esquive réussie.');
  assert.equal(etat(q).tirs[dernierTir(q)]!.regle!.sur, null);
});

test('la séance d\'exemple : son combat spatial est lisible par le module, du premier état au dernier', () => {
  const { journal, etats } = SEANCE_EXEMPLE.paquet;
  const entrees = (journal.entrees as { entree: Entree }[]).map((l) => l.entree).filter((e) => e.sorte.startsWith(`${MODULE_ESPACE}:`));
  assert.deepEqual(entrees.map((e) => e.sorte.split(':')[1]), ['debuter', 'soutenir', 'agir', 'total', 'trancher', 'tirer', 'tir_total', 'tir_degats', 'regler', 'suivant']);
  for (const e of entrees) assert.ok(espace.commandes[e.sorte.split(':')[1]!]!.schema.safeParse(e.donnees).success, e.sorte);
  assert.ok('etat' in espace.valider(etats['episode:accrochage']!.etat, CONTEXTE as never));
  assert.deepEqual([M, 'vaisseau.le-colibri'].map((k) => (etats[`entite:${k}`]!.etat as EtatVaisseau).coque.pv), [21, 14]);
});
