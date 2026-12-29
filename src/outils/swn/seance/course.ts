import { z } from 'zod';

import {
  refParticipant, type CheminOuvert, type Commande, type CommandeEnvoyee, type Decision, type DefCommande, type EntreeDecidee, type Hasard, type ImageVue,
  type ModuleSeance, type Naissance, type Noms, type Proposition,
} from '../../table/seance/contrat.js';
import { appliquerEcart, type Borne, type Ecart } from '../../table/seance/ecarts.js';
import { MODULE_FIL, type De, type Dit, type Jet, type PartLue } from '../../table/seance/entree.js';
import type { EtatFil } from '../../table/seance/types-fil.js';
import { analyserDes, lancer } from '../personnages/des.js';
import {
  ACTIONS_COURSE, CLES_ACTION, GENERALES_COURSE, MALUS_ERUPTION, MALUS_VISE, PHASES_COURSE, PRIX_TIR, VOIR_COURSE,
  aDesResultats, aTrait, armesDispo, armesEnPanne, armureDe, arrivee, baseJet, bonusInitiative, bonusToucher, caCible, caDe, ciblesDe, contreCible, courseDe, crisesDe,
  degatsNets, derriere, devant, egalites, engagerConcurrent, estBloque, estChasseur, etapeDe, fermeAction, fermePersonne, fermeTenezBon, fermeTir,
  fileCaisses, gainDe, general, jetsAttendus, joueApres, mancheNeuve, modsDe, montreDe, nomCrise, ordreDeJeu, pcDepart, planDe, pointsDe, prendrait, repareDe,
  routeDe, schemaEtatCourse, seuilChoc, suivantDe, titulaires, valeurAuPoste, valeurLibre,
  type ActionCourse, type Concurrent, type ContexteCourse, type CoupCourse, type EtatCourse, type Fait, type Fermeture, type JetCourse, type LectureCourse,
  type PhaseCourse, type TirCourse, type VoirCourse,
} from './course-regles.js';
import { deNom } from '../../table/seance/nommer.js';
import { EXEMPLAIRES, GENRE_COURSE, schemaElementCourse, type Carte, type ElementCourse, type Etape } from './elements-course.js';
import { schemaPoste } from './vaisseau.js';

/**
 * A race in the session (session model § 5.5): the episode module `swn/course`. A stage after the other, each with its crates,
 * its actions, its race rolls and its ranking; the shots are simulated, on copies.
 *
 * NOTHING HERE LEAVES THE EPISODE: every delta is in its own space, it declares no durable action, and no ship of the session
 * is ever written. What a competitor takes in a race is forgotten with it.
 *
 * Each thing that can be changed alone is an entry of its own: a roll and how it ended, a blow and the crisis in its place, a
 * race roll with its shock. What follows another entry names the NAME THAT ENTRY DREW (`suit`), so that it falls with it.
 */

/** The key of this session module; the same as the genre of its element. */
export const MODULE_COURSE = GENRE_COURSE;
const REGLES = 1;
const FORME = 1;

/** The measures of this module, for the declaration of the tool. The hit points and the points of a race are their sums. */
export const MESURES_COURSE = [
  { nom: 'swn.course.pv_perdus', libelle: 'PV perdus en course', unite: 'PV' },
  { nom: 'swn.course.pv_rendus', libelle: 'PV rendus en course', unite: 'PV' },
  { nom: 'swn.course.points', libelle: 'Points de course', unite: 'points' },
  { nom: 'swn.course.points_chauffe', libelle: 'Points de chauffe', unite: 'points' },
];

// ---- The commands.

const cle = z.string().min(1).max(64);
const nomTire = z.string().min(1).max(64);
const total = z.int().min(-50).max(200);
const degats = z.int().min(0).max(1000);
const numeroCrise = z.int().min(1).max(6);
const competence = { competence: z.string().min(1).max(64).optional(), attribut: z.string().min(1).max(8).optional() };
const sorte = (nom: string): string => `${MODULE_COURSE}:${nom}`;
/** Which entries draw the name of a roll, of a shot, of a blow, of a crisis. */
const suitJet = { champ: 'jet', sortes: ['agir', 'depasser', 'gerer_crise'].map(sorte) };
const suitTir = { champ: 'tir', sortes: ['tirer', 'tir_chasseur'].map(sorte) };
const suitCoup = { champ: 'coup', sortes: ['toucher', 'jeter', 'carte_jouer', 'coup', 'phase'].map(sorte) };

/**
 * What everyone reads. Neither the roll of a ship of the GM, nor what a ship lost: that is in `soi`, for those aboard. A competitor
 * is named by its key in the element, which is no key of the session.
 */
const partTable = z.discriminatedUnion('modele', [
  z.strictObject({ modele: z.literal('swn.course.route'), donnees: z.strictObject({ concurrent: cle, route: cle }) }),
  z.strictObject({ modele: z.literal('swn.course.etape'), donnees: z.strictObject({ etape: z.int(), titre: z.string() }) }),
  z.strictObject({ modele: z.literal('swn.course.tour'), donnees: z.strictObject({ concurrent: cle }) }),
  z.strictObject({ modele: z.literal('swn.course.caisse'), donnees: z.strictObject({ concurrent: cle, ramassee: z.boolean() }) }),
  z.strictObject({ modele: z.literal('swn.course.carte'), donnees: z.strictObject({ concurrent: cle, carte: z.string() }) }),
  z.strictObject({ modele: z.literal('swn.course.action'), donnees: z.strictObject({ concurrent: cle, action: z.string(), reussi: z.boolean() }) }),
  z.strictObject({ modele: z.literal('swn.course.touche'), donnees: z.strictObject({ concurrent: cle, par: cle.nullable() }) }),
  z.strictObject({ modele: z.literal('swn.course.eclat'), donnees: z.strictObject({ concurrent: cle, quoi: z.enum(['chasseur', 'rocher']) }) }),
  z.strictObject({ modele: z.literal('swn.course.crise'), donnees: z.strictObject({ concurrent: cle, crise: numeroCrise }) }),
  z.strictObject({ modele: z.literal('swn.course.jet'), donnees: z.strictObject({ concurrent: cle, passe: z.boolean() }) }),
  z.strictObject({
    modele: z.literal('swn.course.classement'),
    donnees: z.strictObject({ etape: z.int(), classement: z.array(z.strictObject({ nom: z.string(), points: z.int() })), arrets: z.array(cle) }),
  }),
]);
/** What those aboard read of their own ship. */
const partSoi = z.discriminatedUnion('modele', [
  z.strictObject({ modele: z.literal('swn.course.caisse'), donnees: z.strictObject({ concurrent: cle, ramassee: z.boolean(), carte: z.strictObject({ nom: z.string(), texte: z.string() }).nullable() }) }),
  z.strictObject({ modele: z.literal('swn.course.touche'), donnees: z.strictObject({ concurrent: cle, par: cle.nullable(), perdu: z.int(), reste: z.int() }) }),
  z.strictObject({ modele: z.literal('swn.course.jet'), donnees: z.strictObject({ concurrent: cle, total: z.int(), seuil: z.int().nullable(), passe: z.boolean(), perdu: z.int(), reste: z.int() }) }),
]);
const publique = { table: partTable, soi: partSoi };

/** The fields the GM changes by hand on a competitor. */
export const CHAMPS_REGLABLES = ['points', 'chauffe', 'pv', 'pv_max', 'pc', 'initiative', 'bonus_course', 'ca', 'vitesse', 'armure', 'competence'] as const;
/** What the GM takes off by hand, as if it had not been; what it had cost stays paid. */
export const OTABLES = ['effet', 'arme', 'fait', 'contre', 'malus', 'crise_prise', 'capteurs', 'boost', 'rocher', 'carte'] as const;

const def = (forme: Record<string, z.ZodType>, plus: Partial<DefCommande> = {}): DefCommande => ({ forme: 1, schema: z.strictObject(forme), ...plus });
const J = { joueur: true } as const;

const commandes: Record<string, DefCommande> = {
  // -- Before the race.
  /** Copies these competitors of the element, and rolls the initiative of the ships of the GM. */
  engager: def({ concurrents: z.array(cle).min(1).max(10) }),
  equipage: def({ concurrent: cle, membre: refParticipant(), poste: schemaPoste.nullable() }),
  route: def({ concurrent: cle, route: cle }, { ...J, public: publique }),
  /** `de`: the die rolled on the table; `lancer`: the app rolls it. */
  initiative: def({ concurrent: cle, de: z.int().min(1).max(8).optional(), lancer: z.literal(true).optional() }),
  /** Separates those of a same initiative: in this order, or by rolls. */
  departager: def({ initiative: z.int(), ordre: z.array(cle).min(2).max(10).optional() }),
  // -- The stage.
  partir: def({}, { public: publique }),
  phase: def({ vers: z.enum(PHASES_COURSE) }, { public: publique }),
  valider: def({}, { public: publique }),
  /** What the players' screen shows of the race, until the next stage. */
  voir: def({ quoi: z.enum(VOIR_COURSE) }),
  // -- The crates.
  caisses_lancer: def({}),
  caisse: def({ concurrent: cle, de: z.int().min(1).max(6) }, { ...J, public: publique }),
  carte_jouer: def({ concurrent: cle, cible: cle.optional() }, { ...J, public: publique }),
  /** Hands a card over; without `de`, from the pile. */
  carte_donner: def({ a: cle, de: cle.optional(), carte: cle.optional() }),
  // -- The actions.
  suivant: def({ depuis_pas: z.int().min(0) }, { public: publique }),
  agir: def({ concurrent: cle, action: z.enum(CLES_ACTION), contre: cle.optional() }, { ...J }),
  soutien: def({ concurrent: cle }, J),
  devoir: def({ concurrent: cle }, J),
  depasser: def({ concurrent: cle, ...competence }, J),
  gerer_crise: def({ concurrent: cle, crise: nomTire, ...competence }, J),
  jet_regler: def({ jet: nomTire, seuil: z.int().optional(), bonus: z.int().optional(), niveau: z.int().min(0).optional(), contre: cle.optional(), ...competence }, { suit: suitJet }),
  /** The app rolls one side of a roll. */
  lancer: def({ jet: nomTire, cote: z.enum(['agit', 'contre']) }, { suit: suitJet }),
  total: def({ jet: nomTire, total }, { ...J, suit: suitJet }),
  total_contre: def({ jet: nomTire, total }, { suit: suitJet }),
  /** How a roll ends, and what follows. Written by the module as soon as nothing is missing; « Changer » is the same command with `remplace`. */
  trancher: def({ jet: nomTire, res: z.enum(['fait', 'rate']), arme: z.string().min(1).max(200).optional() }, { suit: suitJet, public: publique }),
  // -- The shots.
  tirer: def({ concurrent: cle, armes: z.array(z.string().min(1).max(200)).max(12), vise: z.literal(true).optional(), toutes: z.literal(true).optional() }, J),
  tir_chasseur: def({ chasseur: cle }),
  tir_total: def({ tir: nomTire, total }, { ...J, suit: suitTir }),
  tir_degats: def({ tir: nomTire, total: degats }, { ...J, suit: suitTir }),
  toucher: def({ tir: nomTire, cible: cle, systeme: z.string().min(1).max(200).optional() }, { suit: suitTir, public: publique }),
  rater: def({ tir: nomTire }, { suit: suitTir }),
  coup: def({ concurrent: cle, n: degats }, { public: publique }),
  // -- The crises.
  crise_a_la_place: def({ coup: nomTire, crise: numeroCrise.optional(), tenez_bon: z.literal(true).optional() }, { suit: suitCoup, public: publique }),
  /** Gives the crisis up and takes the blow after all. */
  sans_crise: def({ crise: nomTire }, { suit: { champ: 'crise', sortes: [sorte('crise_a_la_place')] } }),
  crise: def({ concurrent: cle, crise: numeroCrise.optional() }, { public: publique }),
  crise_oter: def({ concurrent: cle, crise: nomTire }),
  // -- The race rolls.
  jets_lancer: def({}),
  /** `total`: 2d6 and the base of the ship, said by the players; absent, the app rolls. The module adds what the stage changes. */
  jeter: def({ concurrent: cle, total: total.optional() }, { ...J, public: publique }),
  refaire: def({ jet: nomTire }, { suit: { champ: 'jet', sortes: [sorte('jeter')] } }),
  // -- What the GM leaves to the app, and what they put right.
  conduire: def({ concurrent: cle }),
  regler: def({ concurrent: cle, champ: z.enum(CHAMPS_REGLABLES), valeur: z.int() }),
  oter: def({ concurrent: cle, quoi: z.enum(OTABLES), cle: z.string().min(1).max(200).optional() }),
  /** Puts a fighter of the patrol in this state. */
  chasseur: def({ chasseur: cle, etat: z.enum(['pret', 'tire', 'abattu', 'desactive']) }),
};

const chemins: CheminOuvert[] = [];

// ---- A decision being written.

/** A refusal of play on its way out. */
class Non extends Error { constructor(readonly code: string, readonly raison: string, readonly champ?: string) { super(code); } }
const non = (code: string, raison: string, champ?: string): never => { throw new Non(code, raison, champ); };
const ferme = (f: Fermeture): void => { if (f) non(f.code, f.raison); };

const seg = (s: string): string => s.replace(/~/g, '~0').replace(/\//g, '~1');
const possede = (o: object, k: string): boolean => Object.hasOwn(o, k);
const FACES_FORMULE = [2, 3, 4, 6, 8, 10, 12, 20, 100];
const formule = (n: number, faces: number, bonus: number): { formule?: string } =>
  (FACES_FORMULE.includes(faces) && n <= 99 && Math.abs(bonus) <= 999 ? { formule: `${n}d${faces}${bonus === 0 ? '' : bonus > 0 ? `+${bonus}` : bonus}` } : {});

/**
 * A decision being written: each delta is applied AT ONCE to a working copy (`s`), by the very function that folds, so that what
 * follows in the same command reads what came before. Nothing outside is changed.
 */
class Main {
  s: EtatCourse;
  readonly entrees: EntreeDecidee[] = [];
  readonly suites: Commande[] = [];
  /** The race as prepared; `null`: improvised, or gone. */
  readonly d: ElementCourse | null;

  constructor(readonly l: LectureCourse, readonly c: Commande, readonly espace: string, etat: EtatCourse, readonly h: Hasard) {
    this.s = etat;
    this.d = courseDe(l, etat.element);
    this.ouvrir(c.sorte.slice(MODULE_COURSE.length + 1), c.donnees);
    const e = this.e;
    if (c.remplace !== undefined) e.remplace = c.remplace;
    if (c.cause !== undefined) e.cause = c.cause;
  }

  /** The entry being written. */
  get e(): EntreeDecidee { return this.entrees[this.entrees.length - 1]!; }
  /** Begins an entry: the first is the mother, the others are its daughters. */
  ouvrir(nom: string, donnees: Record<string, unknown>): void {
    this.entrees.push({ sorte: sorte(nom), forme: 1, regles: REGLES, donnees, ecarts: [], annulable: 'repere' });
  }
  get etape(): Etape | null { return etapeDe(this.d, this.s.etape); }

  v(id: string): Concurrent { return possede(this.s.v, id) ? this.s.v[id]! : non('concurrent_inconnu', `« ${id} » n’est pas engagé.`, 'concurrent'); }

  ecart(e: Ecart): number {
    const r = appliquerEcart(this.s, e);
    if ('impossible' in r) throw new Error(`race: ${e.chemin}: ${r.impossible}`);
    this.s = r.doc as EtatCourse;
    return this.e.ecarts.push(e) - 1;
  }
  valeur(chemin: string, apres: unknown): void { this.ecart({ espace: this.espace, chemin, g: 'valeur', apres }); }
  retirer(chemin: string): void { this.ecart({ espace: this.espace, chemin, g: 'valeur' }); }
  nombre(chemin: string, delta: number, bornes: [Borne, Borne] = [0, null]): number { return this.ecart({ espace: this.espace, chemin, g: 'nombre', delta, bornes }); }
  ajouter(chemin: string, ...plus: unknown[]): void { this.ecart({ espace: this.espace, chemin, g: 'ensemble', plus }); }
  enlever(chemin: string, ...moins: unknown[]): void { this.ecart({ espace: this.espace, chemin, g: 'ensemble', moins }); }

  /** Moves hit points, measured; gives how many really moved. */
  pv(id: string, delta: number): number {
    const avant = this.v(id).pv;
    if (delta === 0) return 0;
    const ecart = this.nombre(`/v/${id}/pv`, delta, [0, { chemin: `/v/${id}/pv_max` }]);
    const bouge = Math.abs(this.v(id).pv - avant);
    if (bouge > 0) this.mesure(delta < 0 ? 'pv_perdus' : 'pv_rendus', bouge, id, ecart);
    return bouge;
  }
  points(id: string, champ: 'points' | 'chauffe', delta: number): void {
    const avant = this.v(id)[champ];
    const ecart = this.nombre(`/v/${id}/${champ}`, delta);
    const bouge = this.v(id)[champ] - avant;
    if (bouge !== 0) this.mesure(champ === 'points' ? 'points' : 'points_chauffe', bouge, id, ecart);
  }
  mesure(nom: string, valeur: number, sujet: string, ecart: number): void {
    (this.e.mesures ??= []).push({ nom: `swn.course.${nom}`, valeur, sujet, ecart });
  }

  /** Rolls dice and writes them; gives their sum. */
  des(quoi: string, n: number, faces: number, plus: { bonus?: number; seuil?: number | null } = {}): number {
    const des: De[] = lancer(n, faces, () => this.h.reel()).map((valeur) => ({ faces, valeur, garde: true }));
    const { bonus = 0, seuil } = plus;
    const somme = des.reduce((a, d) => a + d.valeur, 0) + bonus;
    this.jet({ cle: quoi, ...formule(n, faces, bonus), des, bonus, total: somme, source: 'app', ...(seuil == null ? {} : { seuil }) });
    return somme;
  }
  /** Rolls a damage formula. */
  degats(quoi: string, f: string): number {
    const a = analyserDes(f) ?? non('formule_illisible', `« ${f} » n’est pas une formule de dés.`);
    return Math.max(0, this.des(quoi, a.n, a.faces, { bonus: a.bonus }));
  }
  jet(j: Jet): void { (this.e.jets ??= []).push(j); }
  /** One of these at random: a die with as many faces, none when there is no choice. */
  unDe<T>(quoi: string, liste: readonly T[]): T { return liste.length === 1 ? liste[0]! : liste[this.des(quoi, 1, liste.length) - 1]!; }

  dit(modele: string, donnees: Record<string, unknown>): void { this.e.dit = { modele: `swn.course.${modele}`, donnees }; }
  table(modele: string, donnees: Record<string, unknown>): void { this.e.public = { ...this.e.public, table: { modele: `swn.course.${modele}`, donnees } }; }
  /** What those aboard read: the players' ship when it is in the session, else its crew one by one. */
  soi(v: Concurrent, modele: string, donnees: Record<string, unknown>): void {
    if (!v.joueurs) return;
    const part: PartLue = { modele: `swn.course.${modele}`, donnees };
    const qui = (v.participant === null ? Object.keys(v.equipage) : [v.participant]).filter((k) => this.l.participant(k) !== undefined);
    if (qui.length > 0) this.e.public = { ...this.e.public, soi: Object.fromEntries(qui.map((k) => [k, part])) };
  }
  /** A command of this module, or of another, decided after this one on what it leaves. */
  suite(s: string, donnees: Record<string, unknown>, espace?: string): void {
    this.suites.push({ sorte: s, forme: 1, donnees, acteur: this.c.acteur, ou: this.c.ou, ...(espace === undefined ? {} : { espace }) });
  }
}

// ---- What the gestures have in common.

type Geste = (m: Main, d: Record<string, never>) => void;

/** The race must be running: a stage open, whose points are not counted. */
function enCourse(m: Main, ...phases: PhaseCourse[]): Etape {
  const e = m.etape;
  if (!e || m.s.phase === 'preparation' || m.s.phase === 'fin') return non('pas_en_course', 'Aucune étape n’est ouverte.');
  if (m.s.valide) non('etape_validee', 'Cette étape est validée : elle ne change plus.');
  if (phases.length > 0 && !phases.includes(m.s.phase)) non('mauvais_moment', 'Ce n’est pas le moment de l’étape pour cela.');
  return e;
}
/** Its turn begins: what lasted until then ends. */
function debutTour(m: Main, id: string): void {
  for (const [nom, x] of Object.entries(m.v(id).effets)) if (x.duree === 'tour' && x.etape !== m.s.etape) m.retirer(`/v/${id}/effets/${nom}`);
}
/** Who acts at this post: the one acted for, else who holds the post, else the crew as a whole. */
function quiAgit(m: Main, v: Concurrent, poste: Fait['poste']): string | null {
  const pour = m.c.acteur.pour;
  if (pour !== undefined && pour !== v.participant) {
    if (!possede(v.equipage, pour)) non('pas_a_bord', 'Cette personne n’est pas à bord.');
    return pour;
  }
  return poste === 'general' ? null : titulaires(v, poste)[0] ?? null;
}
function noter(m: Main, id: string, action: string, poste: Fait['poste'], par: string | null): void {
  m.ajouter(`/v/${id}/manche/faits`, { cle: m.h.cle(), action, poste, par });
}
const eruption = (m: Main, poste: Fait['poste']): number => (m.etape?.drapeaux.eruption && poste === 'comms' ? MALUS_ERUPTION : 0);
const plusOuNul = (n: number | null, plus: number): number | null => (n === null ? null : n + plus);

/** Takes command points from a competitor: at once when it plays later at this stage, else at the next one. */
function priver(m: Main, id: string, par: string, n: number): void {
  if (joueApres(m.s, m.etape, id, par)) m.nombre(`/v/${id}/pc`, -n); else m.nombre(`/v/${id}/malus`, n);
}

/** Lays a crisis, and what it does at once. */
function poserCrise(m: Main, id: string, crise: number, tenu = false): string {
  const v = m.v(id);
  const nom = m.h.cle();
  const libres = crise === 5 ? armesDispo(v) : [];
  const arme = libres.length > 0 ? m.unDe('arme', libres) : undefined;
  const pc = crise === 3 ? Math.min(2, v.pc) : undefined;
  m.valeur(`/v/${id}/crises/${nom}`, { crise, ...(crise === 4 ? { age: 0 } : {}), ...(arme === undefined ? {} : { arme }), ...(pc === undefined ? {} : { pc }), ...(tenu ? { tenu } : {}) });
  if (pc) m.nombre(`/v/${id}/pc`, -2);
  return nom;
}
/** Takes a crisis back as if it had never been. When it stood in the place of a blow, what allowed it is `rendreException`'s. */
function reprendreCrise(m: Main, id: string, nom: string): void {
  const c = m.v(id).crises[nom];
  if (!c) return;
  m.retirer(`/v/${id}/crises/${nom}`);
  if (c.pc) m.nombre(`/v/${id}/pc`, c.pc);
}

/** Gives back what allowed a crisis in the place of a blow, and only that: the one of the stage, or « Tenez bon ! ». */
function rendreException(m: Main, id: string, crise: string): void {
  const v = m.v(id);
  if (v.crises[crise]?.tenu) {
    m.valeur(`/v/${id}/manche/tenez_bon`, false);
    m.enlever(`/v/${id}/manche/faits`, ...v.manche.faits.filter((f) => f.action === 'tenez_bon'));
  } else m.valeur(`/v/${id}/manche/crise_prise`, false);
}

/** What a blow takes from a ship: its hit points, and the weapon aimed at when something goes through. */
function porter(m: Main, coup: Omit<CoupCourse, 'perdu' | 'du' | 'crise'> & { du?: boolean }): { nom: string; perdu: number } {
  const nom = m.h.cle();
  const du = coup.du === true;
  const perdu = du ? 0 : m.pv(coup.sur, -coup.net);
  const arme = coup.net > 0 ? coup.arme : null;
  if (arme !== null) m.ajouter(`/v/${coup.sur}/armes_touchees`, arme);
  m.valeur(`/coups/${nom}`, { ...coup, arme, perdu, du, crise: null });
  return { nom, perdu };
}
/** Takes a blow back whole, or the crisis that stood in its place. */
function reprendreCoup(m: Main, nom: string): void {
  const coup = m.s.coups[nom];
  if (!coup || !possede(m.s.v, coup.sur)) return;
  if (coup.crise !== null) {
    rendreException(m, coup.sur, coup.crise);
    reprendreCrise(m, coup.sur, coup.crise);
  }
  else {
    m.pv(coup.sur, coup.perdu);
    if (coup.arme !== null) m.enlever(`/v/${coup.sur}/armes_touchees`, coup.arme);
  }
  m.retirer(`/coups/${nom}`);
}

// ---- The rolls of the actions.

/** Pays an action and lays its roll. A crew of the GM rolls and concludes at once. */
function essayer(m: Main, id: string, action: JetCourse['action'], par: string | null, x: { bonus: number | null; niveau: number; seuil: number | null; prix: number; poste: Fait['poste']; contre?: string; crise?: string }): void {
  debutTour(m, id);
  const v = m.v(id);
  if (x.prix > 0) m.nombre(`/v/${id}/pc`, -x.prix);
  if (action === 'controle') m.nombre(`/v/${id}/controles`, 1);
  noter(m, id, action, x.poste, par);
  const nom = m.h.cle();
  const auMj = par === null && !v.joueurs;
  const opposant = x.contre === undefined ? null : defense(m, x.contre);
  const j: JetCourse = {
    v: id, par, action, bonus: x.bonus, niveau: x.niveau, seuil: x.seuil, total: null,
    contre: x.contre ?? null, bonus_contre: opposant?.bonus ?? null, total_contre: null, crise: x.crise ?? null, res: null,
  };
  if (auMj && x.bonus !== null) j.total = m.des('action', 2, 6, { bonus: x.bonus, seuil: x.seuil });
  if (opposant?.lance) j.total_contre = m.des('contre', 2, 6, { bonus: opposant.bonus ?? 0 });
  m.valeur(`/jets/${nom}`, j);
  m.dit('action', { concurrent: id, nom: v.nom, action, par, prix: x.prix, total: j.total, seuil: x.seuil, ...(x.contre === undefined ? {} : { contre: m.v(x.contre).nom }) });
  conclure(m, nom);
}
/** Who answers an opposed roll: the comms of the ship aimed at; a crew of the GM rolls at once. */
function defense(m: Main, id: string): { bonus: number | null; lance: boolean } {
  const v = m.v(id);
  const { bonus } = valeurAuPoste(m.l, v, titulaires(v, 'comms')[0] ?? null, 'comms');
  return { bonus: plusOuNul(bonus, eruption(m, 'comms')), lance: !v.joueurs };
}
const leJet = (m: Main, nom: string): JetCourse => (possede(m.s.jets, nom) ? m.s.jets[nom]! : non('jet_inconnu', 'Ce jet n’est pas à cette étape.', 'jet'));

/**
 * Concludes a roll as soon as nothing is missing: a total, the total of the other side, the weapon to put back when several are
 * out on a ship of the players. Even on an opposed roll: a ship of the players wins against one of the GM, and holds
 * against any.
 */
function conclure(m: Main, nom: string): void {
  const j = leJet(m, nom);
  if (j.res !== null || j.total === null) return;
  const oppose = j.contre !== null;
  const face = oppose ? j.total_contre : j.seuil;
  if (face === null) return;
  const ok = j.total > face || (j.total === face && (!oppose || !m.v(j.contre!).joueurs));
  if (ok && j.action === 'reparations' && m.v(j.v).joueurs && armesEnPanne(m.v(j.v)).length > 1) return;
  const donnees = { jet: nom, res: ok ? 'fait' : 'rate' } as const;
  m.ouvrir('trancher', donnees);
  resoudre(m, nom, donnees.res);
}
/** Writes how a roll ends, and what it gives. */
function resoudre(m: Main, nom: string, res: 'fait' | 'rate', arme?: string): void {
  const j = leJet(m, nom);
  const v = m.v(j.v);
  const id = j.v;
  m.valeur(`/jets/${nom}/res`, res);
  const ok = res === 'fait';
  const effet = (source: ActionCourse): void => m.valeur(`/v/${id}/effets/${m.h.cle()}`, { source, nom: ACTIONS_COURSE[source].nom, ca: j.niveau, jet: 0, duree: 'tour', etape: m.s.etape });
  let n: number | null = null;
  switch (j.action) {
    case 'boost': m.valeur(`/v/${id}/manche/boost`, ok); break;
    case 'capteurs': m.valeur(`/v/${id}/manche/capteurs`, ok); break;
    case 'depasser': n = ok ? j.niveau + 1 : -1; m.nombre(`/v/${id}/pc`, n); break;
    case 'evasives': case 'fantome': if (ok) { effet(j.action); n = j.niveau; } break;
    case 'controle': if (ok) n = m.pv(id, repareDe(v, j.niveau)); break;
    case 'reparations': {
      if (!ok) break;
      const panne = armesEnPanne(v);
      const choisie = arme ?? (panne.length > 1 && v.joueurs ? non('arme_attendue', 'Plusieurs armes sont en panne : laquelle ?', 'arme') : panne[0]);
      if (choisie === undefined) break;
      if (!panne.includes(choisie)) non('arme_inconnue', 'Cette arme n’est pas en panne.', 'arme');
      if (v.armes_touchees.includes(choisie)) m.enlever(`/v/${id}/armes_touchees`, choisie);
      for (const [c, x] of Object.entries(v.crises)) if (x.arme === choisie) m.retirer(`/v/${id}/crises/${c}`);
      break;
    }
    case 'crise': if (ok && j.crise !== null && possede(v.crises, j.crise)) m.retirer(`/v/${id}/crises/${j.crise}`); break;
    case 'surcharge': if (ok && j.contre !== null) { priver(m, j.contre, id, j.niveau); n = j.niveau; } break;
    case 'contremesures': if (ok && j.contre !== null) { n = Math.max(v.manche.contre[j.contre] ?? 0, 2 * j.niveau); m.valeur(`/v/${id}/manche/contre/${j.contre}`, n); } break;
  }
  m.dit('action_finie', { concurrent: id, nom: v.nom, action: j.action, reussi: ok, n, total: j.total, ...(j.contre === null ? {} : { contre: m.v(j.contre).nom }) });
  if (v.joueurs) m.table('action', { concurrent: id, action: j.action, reussi: ok });
}

// ---- The race rolls.

/** Rolls or takes the race roll of a ship, then what it hits. */
function courir(m: Main, id: string, saisi: number | null): void {
  const v = m.v(id);
  const e = m.etape;
  const mods = modsDe(v, e).reduce((a, x) => a + x.n, 0);
  const seuil = seuilChoc(v, e);
  const nom = m.h.cle();
  const base = saisi === null ? baseJet(m.l, v) ?? non('base_inconnue', 'Le bonus de ce vaisseau n’est pas connu : il faut dire son total.', 'total') : 0;
  if (saisi === null) saisi = m.des('course', 2, 6, { bonus: base, seuil });
  else m.jet({ cle: 'course', des: null, total: saisi, source: 'table', ...(seuil === null ? {} : { seuil }) });
  const fait = saisi + mods;
  m.valeur(`/v/${id}/jet`, { nom, saisi, mods, total: fait, seuil });
  const passe = seuil === null || fait >= seuil;
  let perdu = 0;
  if (!passe) {
    const brut = m.des('choc', 4, 6);
    const net = Math.max(0, brut - armureDe(v));
    const coup = porter(m, { sur: id, de: 'choc', tir: null, brut, net, arme: null });
    perdu = coup.perdu;
    m.valeur(`/v/${id}/choc`, { brut, net, coup: coup.nom });
  }
  m.dit(passe ? 'jet' : 'jet_et_choc', { concurrent: id, nom: v.nom, total: fait, mods, seuil, ...(passe ? {} : { perdu, obstacle: e?.obstacle ?? null }) });
  if (v.joueurs) {
    m.table('jet', { concurrent: id, passe });
    m.soi(v, 'jet', { concurrent: id, total: fait, seuil, passe, perdu, reste: m.v(id).pv });
  } else if (!passe) m.table('touche', { concurrent: id, par: null });
}
/** Every race roll is known: the ranking comes by itself, with what the standing start costs. */
function finirJets(m: Main): void {
  if (m.s.phase === 'jets' && jetsAttendus(m.s).length === 0) {
    m.ouvrir('phase', { vers: 'classement' });
    classer(m);
  }
}
/**
 * The ranking. At a standing start, a boosted ship takes one die per ship it has overtaken: that blow is OWED until the stage
 * is validated, so that a race roll made again takes nothing back from the hull.
 */
function classer(m: Main): void {
  m.valeur('/phase', 'classement');
  oublierDus(m);
  const ordre = arrivee(m.s);
  const avant = general(m.s, m.etape);
  if (m.etape?.drapeaux.depart) for (const id of ordre) {
    const v = m.v(id);
    if (v.manche.boost !== true) continue;
    const doubles = avant.slice(0, avant.indexOf(id)).filter((x) => ordre.indexOf(x) > ordre.indexOf(id)).length;
    if (doubles === 0) continue;
    const brut = m.des(`depart.${id}`, doubles, 6);
    porter(m, { sur: id, de: 'depart', tir: null, brut, net: Math.max(0, brut - armureDe(v)), arme: null, du: true });
  }
  m.dit('arrivee', { etape: m.s.etape, ordre: ordre.map((id) => m.v(id).nom) });
}
/** The blows still owed go away, with the crises taken in their place. */
function oublierDus(m: Main): void {
  for (const [nom, c] of Object.entries(m.s.coups)) if (c.du) reprendreCoup(m, nom);
}

// ---- The crates and the cards.

/** One die for a crate: 5 or 6 picks a card up. */
function ramasser(m: Main, id: string, de: number): void {
  const v = m.v(id);
  m.valeur(`/v/${id}/manche/d6`, de);
  const carte = de >= 5 ? piocher(m) : null;
  if (carte) {
    m.valeur(`/v/${id}/carte`, carte.cle);
    m.nombre('/caisses', -1);
  }
  m.dit('caisse', { concurrent: id, nom: v.nom, de, carte: carte?.nom ?? null });
  m.table('caisse', { concurrent: id, ramassee: carte !== null });
  m.soi(v, 'caisse', { concurrent: id, ramassee: carte !== null, carte: carte && { nom: carte.nom, texte: carte.texte } });
}
/** Draws a card, from the pile, then from what has been played; `null` when none is left. */
function piocher(m: Main, voulue?: string): Carte | null {
  const reste = (tas: 'pioche' | 'defausse'): string[] => Object.keys(m.s[tas]).sort().flatMap((k) => Array.from({ length: m.s[tas][k]! }, () => k));
  const tas = reste('pioche').length > 0 && (voulue === undefined || (m.s.pioche[voulue] ?? 0) > 0) ? 'pioche' as const : 'defausse' as const;
  const liste = reste(tas).filter((k) => voulue === undefined || k === voulue);
  const connues = liste.filter((k) => carteDe(m.d, k) !== null);
  if (connues.length === 0) return null;
  const cleCarte = voulue ?? m.unDe('carte', connues);
  m.nombre(`/${tas}/${cleCarte}`, -1);
  return carteDe(m.d, cleCarte);
}
const carteDe = (d: ElementCourse | null, k: string | null): Carte | null => d?.cartes.find((c) => c.cle === k) ?? null;
/** The ships of the GM roll one after the other, until it is a ship of the players' turn. */
function suivreCaisses(m: Main): void {
  for (let id = fileCaisses(m.s, m.etape)[0]; id !== undefined && !m.v(id).joueurs; id = fileCaisses(m.s, m.etape)[0]) {
    const de = lancer(1, 6, () => m.h.reel())[0]!;
    m.ouvrir('caisse', { concurrent: id, de });
    m.jet({ cle: 'caisse', formule: '1d6', des: [{ faces: 6, valeur: de, garde: true }], bonus: 0, total: de, source: 'app' });
    ramasser(m, id, de);
  }
}

// ---- The gestures, one per command.

const gestes: Record<string, Geste> = {
  engager: (m, d) => {
    const { concurrents } = d as unknown as { concurrents: string[] };
    if (!m.d) return non('sans_element', 'Cette course n’est pas préparée : elle n’a ni étapes ni concurrents.');
    if (m.s.phase !== 'preparation') non('course_partie', 'La course est partie : on n’y entre plus.');
    const noms: string[] = [];
    for (const id of concurrents) {
      if (possede(m.s.v, id)) non('deja_engage', `« ${id} » est déjà engagé.`, 'concurrents');
      const i = m.d.concurrents.findIndex((x) => x.cle === id);
      if (i < 0) non('concurrent_inconnu', `« ${id} » n’est pas dans cette course.`, 'concurrents');
      const r = engagerConcurrent(m.l, m.d.concurrents[i]!, i);
      if ('raison' in r) return non('concurrent_injouable', r.raison, 'concurrents');
      const init = r.v.joueurs ? null : m.des(`initiative.${id}`, 1, 8, { bonus: bonusInitiative(m.l, r.v) });
      m.valeur(`/v/${id}`, { ...r.v, initiative: init });
      noms.push(r.v.nom);
    }
    m.dit('engages', { noms });
  },
  equipage: (m, d) => {
    const { concurrent: id, membre, poste } = d as unknown as { concurrent: string; membre: string; poste: z.infer<typeof schemaPoste> | null };
    const v = m.v(id);
    const ailleurs = Object.keys(m.s.v).find((k) => k !== id && possede(m.s.v[k]!.equipage, membre));
    if (ailleurs !== undefined) non('a_bord_ailleurs', `Cette personne est à bord de « ${m.v(ailleurs).nom} ».`, 'membre');
    const ici = v.equipage[membre];
    m.valeur(`/v/${id}/equipage/${membre}`, {
      postes: poste === null ? [] : [...new Set([...(ici?.postes ?? []), poste])], capitaine_stellaire: ici?.capitaine_stellaire ?? null,
    });
    m.dit('equipage', { concurrent: id, nom: v.nom, membre, poste });
  },
  route: (m, d) => {
    const { concurrent: id, route } = d as unknown as { concurrent: string; route: string };
    const v = m.v(id);
    // Before the race the route is the one of the first stage.
    const e = m.s.phase === 'preparation' ? etapeDe(m.d, 1) : enCourse(m, 'caisses', 'actions', 'jets');
    if (v.jet !== null) non('jet_fait', 'Son jet de course est fait : il faut le refaire d’abord.');
    const r = e?.routes.find((x) => x.cle === route) ?? non('route_inconnue', 'Cette route n’est pas à cette étape.', 'route');
    m.valeur(`/v/${id}/route`, r.cle);
    m.dit('route', { concurrent: id, nom: v.nom, route: r.nom ?? r.cle });
    if (v.joueurs) m.table('route', { concurrent: id, route: r.cle });
  },
  initiative: (m, d) => {
    const { concurrent: id, de, lancer: app } = d as unknown as { concurrent: string; de?: number; lancer?: true };
    const v = m.v(id);
    if ((de === undefined) === (app === undefined)) non('initiative_double', 'Dire le dé, ou laisser l’app le lancer.', 'de');
    const bonus = bonusInitiative(m.l, v);
    const n = de === undefined ? m.des('initiative', 1, 8, { bonus }) : de + bonus;
    if (de !== undefined) m.jet({ cle: 'initiative', ...formule(1, 8, bonus), des: null, bonus, total: n, source: 'table' });
    m.valeur(`/v/${id}/initiative`, n);
    m.dit('initiative', { concurrent: id, nom: v.nom, total: n });
  },
  departager: (m, d) => {
    const { initiative, ordre } = d as unknown as { initiative: number; ordre?: string[] };
    const eux = Object.keys(m.s.v).filter((k) => m.s.v[k]!.initiative === initiative);
    if (eux.length < 2) non('sans_egalite', `Personne n’est à égalité à ${initiative}.`, 'initiative');
    if (ordre !== undefined && (ordre.length !== eux.length || new Set(ordre).size !== eux.length || !ordre.every((k) => eux.includes(k)))) non('ordre_incomplet', 'L’ordre nomme une fois chacun des vaisseaux à égalité.', 'ordre');
    // By rolls, those still even roll again among themselves; a long run of equal dice leaves the order of the element.
    const ranger = (l: string[], tour: number): string[] => {
      if (l.length < 2 || tour > 5) return l;
      const des = l.map((k) => [k, m.des(`egalite.${k}`, 1, 8)] as const);
      return [...new Set(des.map(([, n]) => n))].sort((a, b) => b - a).flatMap((n) => ranger(des.filter(([, x]) => x === n).map(([k]) => k), tour + 1));
    };
    const range = ordre ?? ranger(eux, 1);
    range.forEach((k, n) => m.valeur(`/v/${k}/egal`, { i: initiative, n }));
    m.dit('departage', { initiative, noms: range.map((k) => m.v(k).nom) });
  },

  partir: (m) => {
    const { s } = m;
    if (!m.d) return non('sans_element', 'Cette course n’a pas d’étape : elle se prépare dans la séance.');
    if (Object.keys(s.v).length === 0) non('sans_concurrent', 'Personne n’est engagé.');
    const n = s.etape + 1;
    const e = etapeDe(m.d, n);
    if (!e) return non('derniere_etape', 'C’était la dernière étape.');
    if (s.etape > 0 && !s.valide) non('etape_non_validee', 'L’étape en cours n’est pas validée.');
    const sortie = etapeDe(m.d, s.etape)?.drapeaux.chauffe === true && !e.drapeaux.chauffe && !e.drapeaux.fin;
    m.e.annulable = 'dernier';
    m.e.ou = { repere: `etape-${n}` };
    m.valeur('/etape', n);
    m.valeur('/phase', e.drapeaux.fin ? 'fin' : e.drapeaux.caisses ? 'caisses' : 'actions');
    m.valeur('/valide', false);
    m.valeur('/caisses', e.drapeaux.caisses ?? 0);
    m.valeur('/actif', null);
    if (s.voir !== undefined) m.retirer('/voir');
    for (const tas of ['joues', 'jets', 'tirs', 'coups', 'patrouille'] as const) m.valeur(`/${tas}`, {});
    for (const id of Object.keys(s.v)) {
      const v = m.v(id);
      m.valeur(`/v/${id}/manche`, mancheNeuve());
      m.valeur(`/v/${id}/jet`, null);
      m.valeur(`/v/${id}/choc`, null);
      const voulue = s.etape === 0 && v.route !== null ? v.route : v.conduite.route;
      m.valeur(`/v/${id}/route`, (e.routes.find((r) => r.cle === voulue) ?? e.routes[0])?.cle ?? null);
      if (sortie) {
        // The workshop, between the warm-up and the first stage: everything is put back in order.
        m.pv(id, v.pv_max - v.pv);
        for (const champ of ['crises', 'effets'] as const) m.valeur(`/v/${id}/${champ}`, {});
        m.valeur(`/v/${id}/armes_touchees`, []);
        m.valeur(`/v/${id}/controles`, 0);
      }
      for (const [nom, x] of Object.entries(m.v(id).effets)) if (x.duree === 'etape') m.retirer(`/v/${id}/effets/${nom}`);
      if (e.drapeaux.eruption && v.joueurs) m.valeur(`/v/${id}/crises/${m.h.cle()}`, { crise: 3 });
      m.valeur(`/v/${id}/pc`, pcDepart(m.v(id), e));
      m.valeur(`/v/${id}/malus`, 0);
    }
    if (e.drapeaux.patrouille && m.d.patrouille) {
      const proies = general(m.s, e).filter((k) => m.v(k).conduite.profil !== 'champion').slice(0, 2);
      if (proies.length > 1) (e.drapeaux.patrouille === 'deux' ? proies : [proies[0]!, proies[0]!]).forEach((cible, i) => m.valeur(`/patrouille/chasseur-${i + 1}`, { cible, etat: 'pret' }));
    }
    m.dit('etape', { etape: n, titre: e.titre });
    m.table('etape', { etape: n, titre: e.titre });
    // The scene of the stage, unless it is already the one in play: launching it again would play its setting twice.
    if (e.scene !== undefined && m.l.etat<EtatFil>('fil')?.scene !== e.scene) m.suite(`${MODULE_FIL}:lancer`, { scene: e.scene, mise_en_place: 'tout' });
  },
  phase: (m, d) => {
    const { vers } = d as unknown as { vers: PhaseCourse };
    const passages: Partial<Record<PhaseCourse, PhaseCourse[]>> = { caisses: ['actions'], actions: ['caisses', 'jets'], jets: ['actions', 'classement'], classement: ['jets'] };
    enCourse(m);
    if (!passages[m.s.phase]?.includes(vers)) non('passage_interdit', 'On ne passe pas de ce moment de l’étape à celui-là.', 'vers');
    if (vers === 'classement') {
      if (jetsAttendus(m.s).length > 0) non('jets_attendus', 'Le classement se fait au dernier jet de course.');
      return classer(m);
    }
    m.valeur('/phase', vers);
    m.dit('phase', { vers });
  },
  valider: (m) => {
    const e = enCourse(m, 'classement');
    if (!m.d) return;
    if (jetsAttendus(m.s).length > 0) non('jets_attendus', 'Il manque un jet de course.');
    m.e.annulable = 'dernier';
    const champ = e.drapeaux.chauffe ? 'chauffe' as const : 'points' as const;
    const arrets: string[] = [];
    const ordre = arrivee(m.s);
    for (const [i, id] of ordre.entries()) {
      const v = m.v(id);
      let perte = 0;
      for (const [nom, c] of Object.entries(m.s.coups)) if (c.du && c.sur === id) {
        if (c.crise === null) { perte += c.net; m.valeur(`/coups/${nom}/perdu`, c.net); }
        m.valeur(`/coups/${nom}/du`, false);
      }
      for (const nom of crisesDe(v, 4)) {
        const age = v.crises[nom]!.age ?? 0;
        if (age < 1) { m.valeur(`/v/${id}/crises/${nom}/age`, age + 1); continue; }
        perte += m.des(`breche.${id}`, 2, 10);
        m.retirer(`/v/${id}/crises/${nom}`);
      }
      m.pv(id, -perte);
      const arret = m.v(id).pv === 0;
      m.points(id, champ, gainDe(m.d, e, i + 1) - (arret ? Math.min(v[champ] + gainDe(m.d, e, i + 1), m.d.zero_pv.points) : 0));
      if (arret) { arrets.push(id); m.pv(id, m.d.zero_pv.pv); }
    }
    m.valeur('/valide', true);
    const classement = general(m.s, e).map((id) => ({ nom: m.v(id).nom, points: pointsDe(m.v(id), e) }));
    m.dit('classement', { etape: m.s.etape, classement, arrets: arrets.map((id) => m.v(id).nom) });
    m.table('classement', { etape: m.s.etape, classement, arrets });
  },
  voir: (m, d) => {
    const { quoi } = d as unknown as { quoi: VoirCourse };
    if (quoi === 'resultats' && !aDesResultats(m.s)) non('sans_resultat', 'Pas encore de résultats à cette étape.', 'quoi');
    m.valeur('/voir', quoi);
    m.dit('voir', { quoi, fin: m.s.phase === 'fin' });
  },

  caisses_lancer: (m) => {
    enCourse(m, 'caisses');
    const file = fileCaisses(m.s, m.etape);
    if (file.length === 0) non('sans_caisse', 'Plus de caisse à ramasser à cette étape.');
    if (m.v(file[0]!).joueurs) non('aux_joueurs', `C’est à « ${m.v(file[0]!).nom} » de lancer son dé.`);
    m.dit('caisses', { noms: file.map((id) => m.v(id).nom) });
    suivreCaisses(m);
  },
  caisse: (m, d) => {
    const { concurrent: id, de } = d as unknown as { concurrent: string; de: number };
    enCourse(m, 'caisses');
    m.v(id);
    const file = fileCaisses(m.s, m.etape);
    if (!file.includes(id)) non('pas_de_caisse', 'Ce vaisseau n’a pas de caisse à ramasser.', 'concurrent');
    if (file[0] !== id) non('pas_son_tour', `C’est d’abord à « ${m.v(file[0]!).nom} ».`, 'concurrent');
    m.jet({ cle: 'caisse', formule: '1d6', des: null, total: de, source: 'table' });
    ramasser(m, id, de);
    suivreCaisses(m);
  },
  carte_jouer: (m, d) => {
    const { concurrent: id, cible } = d as unknown as { concurrent: string; cible?: string };
    enCourse(m, 'actions', 'jets');
    const v = m.v(id);
    const carte = carteDe(m.d, v.carte) ?? non('sans_carte', `« ${v.nom} » n’a pas de carte.`);
    debutTour(m, id);
    m.valeur(`/v/${id}/carte`, null);
    m.nombre(`/defausse/${carte.cle}`, 1);
    const x = carte.effet;
    let n: number | null = null;
    let sur: string | null = null;
    const effet = (ca: number, jet: number): void => m.valeur(`/v/${id}/effets/${m.h.cle()}`, { source: carte.cle, nom: carte.nom, ca, jet, duree: 'etape', etape: m.s.etape });
    if (x.t === 'jet') { if (v.jet !== null) non('jet_fait', 'Son jet de course est fait : cette carte ne servirait plus.'); effet(0, x.n); n = x.n; }
    if (x.t === 'ca') { effet(x.n, 0); n = x.n; }
    if (x.t === 'pc') { m.nombre(`/v/${id}/pc`, x.n); n = x.n; }
    if (x.t === 'reparer') n = m.pv(id, repareDe(v, valeurAuPoste(m.l, v, titulaires(v, 'ingenierie')[0] ?? null, 'ingenierie').niveau));
    if (x.t === 'brouiller') {
      if (cible === undefined || cible === id || !possede(m.s.v, cible)) return non('cible_attendue', 'Contre quel concurrent ?', 'cible');
      priver(m, cible, id, x.n);
      n = x.n;
      sur = m.v(cible).nom;
    }
    if (x.t === 'mine') {
      const derriereLui = derriere(m.s, m.etape, id);
      if (cible === 'patrouille') {
        const vifs = Object.keys(m.s.patrouille).filter((k) => ['pret', 'tire'].includes(m.s.patrouille[k]!.etat));
        if (vifs.length === 0) non('cible_absente', 'Aucun chasseur à écarter.', 'cible');
        for (const k of vifs) m.valeur(`/patrouille/${k}/etat`, 'desactive');
        sur = m.d?.patrouille?.nom ?? null;
      } else if (cible !== undefined && cible !== derriereLui) non('cible_impossible', 'La mine touche le vaisseau juste derrière, ou la patrouille.', 'cible');
      else if (derriereLui !== null) {
        const brut = m.degats('mine', x.degats);
        const touche = m.v(derriereLui);
        n = porter(m, { sur: derriereLui, de: 'mine', tir: null, brut, net: Math.max(0, brut - armureDe(touche)), arme: null }).perdu;
        sur = touche.nom;
        m.soi(touche, 'touche', { concurrent: derriereLui, par: id, perdu: n, reste: m.v(derriereLui).pv });
      }
    }
    m.dit('carte', { concurrent: id, nom: v.nom, carte: carte.nom, effet: x.t, n, sur });
    m.table('carte', { concurrent: id, carte: carte.nom });
  },
  carte_donner: (m, d) => {
    const { a, de, carte } = d as unknown as { a: string; de?: string; carte?: string };
    const v = m.v(a);
    if (v.carte !== null) non('main_pleine', `« ${v.nom} » a déjà une carte.`, 'a');
    const source = de === undefined ? null : m.v(de);
    if (source && source.carte === null) non('sans_carte', `« ${source.nom} » n’a pas de carte.`, 'de');
    const donnee = source ? carteDe(m.d, source.carte) : piocher(m, carte);
    if (!donnee) return non('sans_carte', 'Cette carte n’est plus dans la pioche.', 'carte');
    if (de !== undefined) m.valeur(`/v/${de}/carte`, null);
    m.valeur(`/v/${a}/carte`, donnee.cle);
    m.dit('carte_donnee', { concurrent: a, nom: v.nom, carte: donnee.nom, de: source?.nom ?? null });
  },

  suivant: (m, d) => {
    const { depuis_pas } = d as unknown as { depuis_pas: number };
    enCourse(m, 'caisses', 'actions');
    if (depuis_pas !== m.s.pas) non('pas_perime', 'Le tour a déjà changé.', 'depuis_pas');
    const id = suivantDe(m.s, m.etape) ?? non('tous_ont_joue', 'Tout le monde a joué : place aux jets de course.');
    if (m.s.phase !== 'actions') m.valeur('/phase', 'actions');
    m.valeur('/pas', m.s.pas + 1);
    m.valeur('/actif', id);
    m.valeur(`/joues/${id}`, true);
    if (estChasseur(id)) return m.dit('tour_chasseur', { chasseur: id, cible: m.v(m.s.patrouille[id]!.cible).nom });
    debutTour(m, id);
    m.dit('tour', { concurrent: id, nom: m.v(id).nom });
    m.table('tour', { concurrent: id });
  },
  agir: (m, d) => {
    const { concurrent: id, action, contre } = d as unknown as { concurrent: string; action: ActionCourse; contre?: string };
    const e = enCourse(m, 'caisses', 'actions');
    const v = m.v(id);
    const a: { poste: z.infer<typeof schemaPoste>; prix: number; seuil?: number; oppose?: true } = ACTIONS_COURSE[action];
    const par = quiAgit(m, v, a.poste);
    ferme(fermeAction(m.l, m.s, e, id, action, par));
    if (a.oppose ? contre === undefined || contre === id || !possede(m.s.v, contre) : contre !== undefined) non('cible_attendue', a.oppose ? 'Contre quel concurrent ?' : 'Cette action ne vise personne.', 'contre');
    const { bonus, niveau } = valeurAuPoste(m.l, v, par, a.poste);
    essayer(m, id, action, par, {
      bonus: plusOuNul(bonus, eruption(m, a.poste)), niveau, prix: a.prix, poste: a.poste,
      seuil: a.seuil === undefined ? null : a.seuil + (action === 'controle' ? v.controles : 0), ...(contre === undefined ? {} : { contre }),
    });
  },
  soutien: (m, d) => {
    const { concurrent: id } = d as unknown as { concurrent: string };
    enCourse(m, 'caisses', 'actions');
    const v = m.v(id);
    const par = quiAgit(m, v, 'capitaine');
    ferme(fermePersonne(m.l, v, par, 'capitaine'));
    if (v.manche.faits.some((f) => f.action === 'soutien')) non('deja_fait', 'Déjà donné à cette étape.');
    debutTour(m, id);
    m.nombre(`/v/${id}/pc`, 2);
    noter(m, id, 'soutien', 'capitaine', par);
    m.dit('soutien', { concurrent: id, nom: v.nom, par });
  },
  devoir: (m, d) => {
    const { concurrent: id } = d as unknown as { concurrent: string };
    enCourse(m, 'caisses', 'actions');
    const v = m.v(id);
    const par = quiAgit(m, v, 'general');
    ferme(fermePersonne(m.l, v, par, 'general'));
    debutTour(m, id);
    m.nombre(`/v/${id}/pc`, 1);
    noter(m, id, 'devoir', 'general', par);
    m.dit('devoir', { concurrent: id, nom: v.nom, par });
  },
  depasser: (m, d) => {
    const { concurrent: id, competence: k, attribut } = d as unknown as { concurrent: string; competence?: string; attribut?: string };
    enCourse(m, 'caisses', 'actions');
    const v = m.v(id);
    const par = quiAgit(m, v, 'general');
    ferme(fermePersonne(m.l, v, par, 'general'));
    essayer(m, id, 'depasser', par, { ...valeurLibre(m.l, v, par, k, attribut), seuil: GENERALES_COURSE.depasser.seuil, prix: 0, poste: 'general' });
  },
  gerer_crise: (m, d) => {
    const { concurrent: id, crise, competence: k, attribut } = d as unknown as { concurrent: string; crise: string; competence?: string; attribut?: string };
    enCourse(m, 'caisses', 'actions');
    const v = m.v(id);
    if (!possede(v.crises, crise)) non('crise_inconnue', 'Cette crise n’est pas sur ce vaisseau.', 'crise');
    const par = quiAgit(m, v, 'general');
    ferme(fermePersonne(m.l, v, par, 'general'));
    essayer(m, id, 'crise', par, { ...valeurLibre(m.l, v, par, k, attribut), seuil: GENERALES_COURSE.crise.seuil, prix: 0, poste: 'general', crise });
  },
  jet_regler: (m, d) => {
    const { jet, seuil, bonus, niveau, contre, competence: k, attribut } = d as unknown as { jet: string; seuil?: number; bonus?: number; niveau?: number; contre?: string; competence?: string; attribut?: string };
    enCourse(m);
    const j = leJet(m, jet);
    if (j.res !== null) non('jet_conclu', 'Ce jet est conclu : changez son résultat.');
    if (k !== undefined || attribut !== undefined) {
      const x = valeurLibre(m.l, m.v(j.v), j.par, k, attribut);
      m.valeur(`/jets/${jet}/bonus`, x.bonus);
      m.valeur(`/jets/${jet}/niveau`, x.niveau);
    }
    if (seuil !== undefined) { if (j.contre !== null) non('jet_oppose', 'Un jet opposé n’a pas de difficulté.', 'seuil'); m.valeur(`/jets/${jet}/seuil`, seuil); }
    if (bonus !== undefined) m.valeur(`/jets/${jet}/bonus`, bonus);
    if (niveau !== undefined) m.valeur(`/jets/${jet}/niveau`, niveau);
    if (contre !== undefined) {
      if (j.contre === null || contre === j.v) non('cible_impossible', 'Ce jet ne peut pas viser ce vaisseau.', 'contre');
      const x = defense(m, contre);
      m.valeur(`/jets/${jet}/contre`, contre);
      m.valeur(`/jets/${jet}/bonus_contre`, x.bonus);
      m.valeur(`/jets/${jet}/total_contre`, x.lance ? m.des('contre', 2, 6, { bonus: x.bonus ?? 0 }) : null);
    }
    m.dit('jet_regle', { concurrent: j.v, nom: m.v(j.v).nom, action: j.action });
    conclure(m, jet);
  },
  lancer: (m, d) => {
    const { jet, cote } = d as unknown as { jet: string; cote: 'agit' | 'contre' };
    enCourse(m);
    const j = leJet(m, jet);
    if (j.res !== null) non('jet_conclu', 'Ce jet est conclu.');
    if (cote === 'contre' && j.contre === null) non('jet_non_oppose', 'Personne ne s’oppose à ce jet.', 'cote');
    const bonus = cote === 'agit' ? j.bonus : j.bonus_contre;
    if (bonus === null) return non('bonus_inconnu', 'Le bonus n’est pas connu : il faut dire le total.');
    const n = m.des(cote === 'agit' ? 'action' : 'contre', 2, 6, { bonus, seuil: cote === 'agit' ? j.seuil : null });
    m.valeur(`/jets/${jet}/${cote === 'agit' ? 'total' : 'total_contre'}`, n);
    m.dit('total', { concurrent: j.v, nom: m.v(cote === 'agit' ? j.v : j.contre!).nom, action: j.action, total: n });
    conclure(m, jet);
  },
  total: (m, d) => dicter(m, d, 'total'),
  total_contre: (m, d) => dicter(m, d, 'total_contre'),
  trancher: (m, d) => {
    const { jet, res, arme } = d as unknown as { jet: string; res: 'fait' | 'rate'; arme?: string };
    enCourse(m);
    const j = leJet(m, jet);
    if (j.res !== null) non('jet_conclu', 'Ce jet est déjà conclu : la même commande, à la place de la première.');
    if (arme !== undefined && (j.action !== 'reparations' || res === 'rate')) non('arme_inutile', 'Ce jet ne remet aucune arme en marche.', 'arme');
    resoudre(m, jet, res, arme);
  },

  tirer: (m, d) => {
    const { concurrent: id, armes, vise, toutes } = d as unknown as { concurrent: string; armes: string[]; vise?: true; toutes?: true };
    const e = enCourse(m, 'caisses', 'actions');
    const v = m.v(id);
    const par = quiAgit(m, v, 'artillerie');
    const mode = toutes ? 'toutes' : vise ? 'vise' : 'simple';
    ferme(fermeTir(m.l, v, par, mode));
    if (toutes && vise) non('tir_impossible', 'On vise avec une seule arme.', 'vise');
    const dispo = armesDispo(v);
    const prises = toutes ? dispo : armes;
    if (!toutes && armes.length !== 1) non('une_arme', 'Une arme, ou toutes.', 'armes');
    for (const a of toutes ? armes : prises) if (!dispo.includes(a)) non('arme_indisponible', 'Cette arme ne peut pas tirer.', 'armes');
    debutTour(m, id);
    m.nombre(`/v/${id}/pc`, -PRIX_TIR[mode]);
    noter(m, id, 'tir', 'artillerie', par);
    prises.forEach((a, i) => tirerArme(m, {
      v: id, par, arme: a, nom: v.armes[a]!.nom, degats: v.armes[a]!.degats, perforant: v.armes[a]!.perforant, traits: v.armes[a]!.traits,
      bonus: bonusToucher(m.l, v, par, v.armes[a]!), mods: (e.drapeaux.tirs ?? 0) + (vise ? MALUS_VISE : 0), vise: vise === true,
    }, i + 1, !v.joueurs));
    m.dit('tir', { concurrent: id, nom: v.nom, par, armes: prises.map((a) => v.armes[a]!.nom), vise: vise === true });
  },
  tir_chasseur: (m, d) => {
    const { chasseur } = d as unknown as { chasseur: string };
    const e = enCourse(m, 'actions');
    const p = m.d?.patrouille;
    const c = possede(m.s.patrouille, chasseur) ? m.s.patrouille[chasseur] : undefined;
    if (!p || !c) return non('chasseur_inconnu', 'Ce chasseur n’est pas à cette étape.', 'chasseur');
    if (c.etat !== 'pret') non('chasseur_indisponible', 'Ce chasseur a déjà tiré, ou ne peut plus.', 'chasseur');
    m.valeur(`/patrouille/${chasseur}/etat`, 'tire');
    m.valeur(`/joues/${chasseur}`, true);
    tirerArme(m, {
      v: chasseur, par: null, arme: null, nom: p.arme.nom, degats: p.arme.degats, perforant: p.arme.perforant ?? 0, traits: p.arme.traits ?? [],
      bonus: p.toucher, mods: e.drapeaux.tirs ?? 0, vise: false,
    }, 1, true);
    m.dit('tir_chasseur', { chasseur, cible: m.v(c.cible).nom, arme: p.arme.nom });
  },
  tir_total: (m, d) => {
    const { tir, total: n } = d as unknown as { tir: string; total: number };
    const t = tirOuvert(m, tir);
    m.jet({ cle: 'toucher', des: null, total: n, source: 'table' });
    m.valeur(`/tirs/${tir}/total`, n + t.mods);
    m.valeur(`/tirs/${tir}/total_2`, null);
    m.dit('tir_total', { nom: nomTireur(m, t.v), total: n + t.mods });
  },
  tir_degats: (m, d) => {
    const { tir, total: n } = d as unknown as { tir: string; total: number };
    const t = tirOuvert(m, tir);
    m.jet({ cle: 'degats', des: null, total: n, source: 'table' });
    m.valeur(`/tirs/${tir}/brut`, n);
    m.valeur(`/tirs/${tir}/brut_2`, null);
    m.dit('tir_degats', { nom: nomTireur(m, t.v), total: n });
  },
  toucher: (m, d) => {
    const { tir, cible, systeme } = d as unknown as { tir: string; cible: string; systeme?: string };
    const t = tirOuvert(m, tir);
    if (!ciblesDe(m.s, m.etape, t.v, t.vise).includes(cible)) non('cible_impossible', 'Ce tir ne peut pas viser cela.', 'cible');
    const tireur = nomTireur(m, t.v);
    const ca = caCible(m.s, m.d, cible);
    const { total: fait, brut } = contreCible(m.s, t, cible);
    if (systeme !== undefined && (!t.vise || !possede(m.s.v, cible))) non('systeme_inutile', 'Seul un tir visé touche une arme.', 'systeme');
    if (!possede(m.s.v, cible)) {
      if (cible === 'rocher') m.valeur(`/v/${t.v}/manche/rocher`, true); else m.valeur(`/patrouille/${cible}/etat`, 'abattu');
      m.valeur(`/tirs/${tir}/res`, { sur: cible, coup: null });
      m.dit('eclat', { nom: tireur, quoi: cible === 'rocher' ? 'rocher' : 'chasseur', total: fait, ca });
      return m.table('eclat', { concurrent: t.v, quoi: cible === 'rocher' ? 'rocher' : 'chasseur' });
    }
    if (brut === null) return non('degats_attendus', 'Il manque les dégâts de ce tir.');
    const v = m.v(cible);
    const visables = t.vise ? armesDispo(v) : [];
    if (systeme !== undefined && !visables.includes(systeme)) non('systeme_inconnu', 'Cette arme n’est pas en état, ou pas sur ce vaisseau.', 'systeme');
    if (systeme === undefined && visables.length > 1) non('systeme_attendu', 'Quelle arme ce tir vise-t-il ?', 'systeme');
    const net = degatsNets(brut, armureDe(v), t.perforant, t.vise);
    const arme = systeme ?? visables[0] ?? null;
    const { nom, perdu } = porter(m, { sur: cible, de: 'tir', tir, brut, net, arme });
    m.valeur(`/tirs/${tir}/res`, { sur: cible, coup: nom });
    m.dit('touche', { nom: tireur, cible: v.nom, total: fait, ca, brut, perdu, reste: m.v(cible).pv, arme: net > 0 && arme !== null ? v.armes[arme]!.nom : null });
    m.table('touche', { concurrent: cible, par: estChasseur(t.v) ? null : t.v });
    m.soi(v, 'touche', { concurrent: cible, par: estChasseur(t.v) ? null : t.v, perdu, reste: m.v(cible).pv });
  },
  rater: (m, d) => {
    const { tir } = d as unknown as { tir: string };
    const t = tirOuvert(m, tir);
    m.valeur(`/tirs/${tir}/res`, { sur: null, coup: null });
    m.dit('rate', { nom: nomTireur(m, t.v), arme: t.nom });
  },
  coup: (m, d) => {
    const { concurrent: id, n } = d as unknown as { concurrent: string; n: number };
    enCourse(m);
    const v = m.v(id);
    const { perdu } = porter(m, { sur: id, de: 'main', tir: null, brut: n, net: n, arme: null });
    m.dit('coup', { concurrent: id, nom: v.nom, perdu, reste: m.v(id).pv });
    m.table('touche', { concurrent: id, par: null });
    m.soi(v, 'touche', { concurrent: id, par: null, perdu, reste: m.v(id).pv });
  },

  crise_a_la_place: (m, d) => {
    const { coup: nom, crise, tenez_bon } = d as unknown as { coup: string; crise?: number; tenez_bon?: true };
    enCourse(m);
    const coup = possede(m.s.coups, nom) ? m.s.coups[nom]! : non('coup_inconnu', 'Ce coup n’est pas à cette étape.', 'coup');
    const v = m.v(coup.sur);
    const id = coup.sur;
    if (coup.crise !== null) non('crise_deja_la', 'Une crise a déjà pris la place de ce coup.');
    if (coup.perdu === 0 && !(coup.du && coup.net > 0)) non('sans_degats', 'Ce coup n’a rien fait : rien à remplacer.');
    if (tenez_bon) {
      ferme(fermeTenezBon(m.l, v));
      m.valeur(`/v/${id}/manche/tenez_bon`, true);
      noter(m, id, 'tenez_bon', 'capitaine', titulaires(v, 'capitaine')[0]!);
    } else {
      if (v.manche.crise_prise) non('crise_deja_prise', 'Une seule crise acceptée par étape.');
      m.valeur(`/v/${id}/manche/crise_prise`, true);
    }
    m.pv(id, coup.perdu);
    if (coup.arme !== null) m.enlever(`/v/${id}/armes_touchees`, coup.arme);
    const n = crise ?? m.des('crise', 1, 6);
    const posee = poserCrise(m, id, n, tenez_bon === true);
    m.valeur(`/coups/${nom}/crise`, posee);
    m.valeur(`/coups/${nom}/perdu`, 0);
    direCrise(m, id, n, posee, { a_la_place: true, tenez_bon: tenez_bon === true });
  },
  sans_crise: (m, d) => {
    const { crise } = d as unknown as { crise: string };
    enCourse(m);
    const [nom, coup] = Object.entries(m.s.coups).find(([, c]) => c.crise === crise) ?? non('crise_inconnue', 'Cette crise n’a pris la place d’aucun coup.', 'crise');
    const id = coup.sur;
    const v = m.v(id);
    rendreException(m, id, crise);
    reprendreCrise(m, id, crise);
    const perdu = coup.du ? 0 : m.pv(id, -coup.net);
    if (coup.arme !== null) m.ajouter(`/v/${id}/armes_touchees`, coup.arme);
    m.valeur(`/coups/${nom}/crise`, null);
    m.valeur(`/coups/${nom}/perdu`, perdu);
    m.dit('sans_crise', { concurrent: id, nom: v.nom, perdu });
  },
  crise: (m, d) => {
    const { concurrent: id, crise } = d as unknown as { concurrent: string; crise?: number };
    enCourse(m);
    m.v(id);
    const n = crise ?? m.des('crise', 1, 6);
    direCrise(m, id, n, poserCrise(m, id, n), {});
  },
  crise_oter: (m, d) => {
    const { concurrent: id, crise } = d as unknown as { concurrent: string; crise: string };
    const v = m.v(id);
    const c = possede(v.crises, crise) ? v.crises[crise]! : non('crise_inconnue', 'Cette crise n’est pas sur ce vaisseau.', 'crise');
    m.retirer(`/v/${id}/crises/${crise}`);
    m.dit('crise_otee', { concurrent: id, nom: v.nom, crise: c.crise });
  },

  jets_lancer: (m) => {
    enCourse(m, 'caisses', 'actions', 'jets');
    const eux = jetsAttendus(m.s).filter((id) => !m.v(id).joueurs);
    if (m.s.phase === 'jets' && eux.length === 0) non('jets_faits', 'Les vaisseaux du MJ ont tous fait leur jet.');
    m.valeur('/phase', 'jets');
    m.valeur('/actif', null);
    // For everyone, the race rolls are a turn that begins.
    for (const id of Object.keys(m.s.v)) debutTour(m, id);
    const bloques = Object.keys(m.s.v).filter((id) => estBloque(m.v(id)));
    m.dit('jets', { noms: eux.map((id) => m.v(id).nom), bloques: bloques.map((id) => m.v(id).nom) });
    // One entry per ship, so that a race roll is made again alone; the last one brings the ranking.
    for (const id of eux) m.suite(sorte('jeter'), { concurrent: id }, m.espace);
    if (eux.length === 0) finirJets(m);
  },
  jeter: (m, d) => {
    const { concurrent: id, total: n } = d as unknown as { concurrent: string; total?: number };
    enCourse(m, 'jets', 'classement');
    const v = m.v(id);
    if (v.jet !== null) non('jet_fait', 'Son jet de course est déjà fait.');
    if (estBloque(v)) non('moteurs_bloques', 'Moteurs bloqués : pas de jet de course.');
    // A roll taken back while the ranking was up: it is no longer the ranking.
    if (m.s.phase === 'classement') m.valeur('/phase', 'jets');
    courir(m, id, n ?? null);
    finirJets(m);
  },
  refaire: (m, d) => {
    const { jet } = d as unknown as { jet: string };
    enCourse(m, 'jets', 'classement');
    const id = Object.keys(m.s.v).find((k) => m.s.v[k]!.jet?.nom === jet) ?? non('jet_inconnu', 'Ce jet de course n’est plus celui d’un vaisseau.', 'jet');
    // Undone later than a new roll, this entry would count two shocks: it is undone only while it is the last gesture.
    m.e.annulable = 'dernier';
    const { choc, nom } = m.v(id);
    m.valeur(`/v/${id}/jet`, null);
    m.valeur(`/v/${id}/choc`, null);
    if (choc) reprendreCoup(m, choc.coup);
    oublierDus(m);
    m.valeur('/phase', 'jets');
    m.dit('jet_refait', { concurrent: id, nom });
  },

  conduire: (m, d) => {
    const { concurrent: id } = d as unknown as { concurrent: string };
    const e = enCourse(m, 'actions');
    const v = m.v(id);
    if (v.joueurs) non('aux_joueurs', 'Les joueurs conduisent ce vaisseau.', 'concurrent');
    if (v.manche.faits.length > 0) non('a_deja_agi', 'Ce vaisseau a déjà agi à cette étape.', 'concurrent');
    const plan = planDe(m.l, m.s, e, id);
    const faits = plan.filter((g) => g.t !== 'choix');
    if (plan.length > 0 && faits.length === 0) non('choix_attendu', 'Reste à dire avec quelle arme il tire.');
    m.dit('conduite', { concurrent: id, nom: v.nom, gestes: plan.map((g) => direGeste(v, g)) });
    for (const g of faits) {
      if (g.t === 'action') m.suite(sorte('agir'), { concurrent: id, action: g.action }, m.espace);
      if (g.t === 'crise') m.suite(sorte('gerer_crise'), { concurrent: id, crise: g.crise }, m.espace);
      if (g.t === 'tir') m.suite(sorte('tirer'), { concurrent: id, armes: [g.arme] }, m.espace);
    }
  },
  regler: (m, d) => {
    const { concurrent: id, champ, valeur } = d as unknown as { concurrent: string; champ: (typeof CHAMPS_REGLABLES)[number]; valeur: number };
    const v = m.v(id);
    const bas = champ === 'pv_max' ? 1 : ['points', 'chauffe', 'pv', 'pc', 'armure'].includes(champ) ? 0 : -100;
    if (valeur < bas || valeur > (champ === 'pv' ? v.pv_max : 10000)) non('valeur_impossible', 'Cette valeur n’est pas possible.', 'valeur');
    if (champ === 'pv') m.pv(id, valeur - v.pv);
    else if (champ === 'points' || champ === 'chauffe') m.points(id, champ, valeur - v[champ]);
    else {
      if (champ === 'pv_max' && valeur < v.pv) m.pv(id, valeur - v.pv);
      m.valeur(`/v/${id}/${champ}`, valeur);
    }
    m.dit('regle', { concurrent: id, nom: v.nom, champ, valeur });
  },
  oter: (m, d) => {
    const { concurrent: id, quoi, cle: k } = d as unknown as { concurrent: string; quoi: (typeof OTABLES)[number]; cle?: string };
    const v = m.v(id);
    const manque = (): never => non('rien_a_oter', 'Il n’y a rien à ôter ici.', 'cle');
    const { manche } = v;
    switch (quoi) {
      case 'effet': if (k === undefined || !possede(v.effets, k)) manque(); m.retirer(`/v/${id}/effets/${seg(k!)}`); break;
      case 'arme': if (k === undefined || !v.armes_touchees.includes(k)) manque(); m.enlever(`/v/${id}/armes_touchees`, k); break;
      case 'contre': if (k === undefined || !possede(manche.contre, k)) manque(); m.retirer(`/v/${id}/manche/contre/${seg(k!)}`); break;
      case 'fait': {
        const f = manche.faits.find((x) => x.cle === k) ?? manque();
        m.enlever(`/v/${id}/manche/faits`, f);
        if (f.action === 'tenez_bon') m.valeur(`/v/${id}/manche/tenez_bon`, false);
        if (f.action === 'boost' || f.action === 'capteurs') m.valeur(`/v/${id}/manche/${f.action}`, null);
        for (const [nom, x] of Object.entries(v.effets)) if (x.source === f.action) m.retirer(`/v/${id}/effets/${nom}`);
        break;
      }
      case 'malus': if (v.malus === 0) manque(); m.valeur(`/v/${id}/malus`, 0); break;
      case 'crise_prise': if (!manche.crise_prise) manque(); m.valeur(`/v/${id}/manche/crise_prise`, false); break;
      case 'capteurs': case 'boost': {
        if (manche[quoi] === null) manque();
        m.valeur(`/v/${id}/manche/${quoi}`, null);
        const f = manche.faits.find((x) => x.action === quoi);
        if (f) m.enlever(`/v/${id}/manche/faits`, f);
        break;
      }
      case 'rocher': if (!manche.rocher) manque(); m.valeur(`/v/${id}/manche/rocher`, false); break;
      case 'carte': if (v.carte === null) manque(); m.nombre(`/pioche/${v.carte}`, 1); m.valeur(`/v/${id}/carte`, null); break;
    }
    m.dit('ote', { concurrent: id, nom: v.nom, quoi });
  },
  chasseur: (m, d) => {
    const { chasseur, etat } = d as unknown as { chasseur: string; etat: string };
    if (!possede(m.s.patrouille, chasseur)) non('chasseur_inconnu', 'Ce chasseur n’est pas à cette étape.', 'chasseur');
    m.valeur(`/patrouille/${chasseur}/etat`, etat);
    // Ready again, it plays again.
    if (etat === 'pret' && possede(m.s.joues, chasseur)) m.retirer(`/joues/${chasseur}`);
    m.dit('chasseur', { chasseur, etat });
  },
};

/** A total said at the table. */
function dicter(m: Main, d: Record<string, never>, champ: 'total' | 'total_contre'): void {
  const { jet, total: n } = d as unknown as { jet: string; total: number };
  enCourse(m);
  const j = leJet(m, jet);
  if (j.res !== null) non('jet_conclu', 'Ce jet est conclu.');
  if (champ === 'total_contre' && j.contre === null) non('jet_non_oppose', 'Personne ne s’oppose à ce jet.');
  m.jet({ cle: champ === 'total' ? 'action' : 'contre', des: null, total: n, source: 'table', ...(champ === 'total' && j.seuil !== null ? { seuil: j.seuil } : {}) });
  m.valeur(`/jets/${jet}/${champ}`, n);
  m.dit('total', { concurrent: j.v, nom: m.v(champ === 'total' ? j.v : j.contre!).nom, action: j.action, total: n });
  conclure(m, jet);
}
/** Lays a shot; the app rolls it at once for a crew of the GM. A flak weapon rolls twice, for a small target. */
function tirerArme(m: Main, t: Omit<TirCourse, 'total' | 'total_2' | 'brut' | 'brut_2' | 'res'>, i: number, lance: boolean): void {
  const deux = aTrait(t, 'flak');
  const bonus = (t.bonus ?? 0) + t.mods;
  const toucher = (n: string): number => m.des(`toucher${n}.${i}`, 1, 20, { bonus });
  const blesse = (n: string): number => m.degats(`degats${n}.${i}`, t.degats);
  const jets = lance ? { total: toucher(''), total_2: deux ? toucher('_2') : null, brut: blesse(''), brut_2: deux ? blesse('_2') : null } : { total: null, total_2: null, brut: null, brut_2: null };
  m.valeur(`/tirs/${m.h.cle()}`, { ...t, ...jets, res: null });
}
function tirOuvert(m: Main, nom: string): TirCourse {
  enCourse(m);
  const t = possede(m.s.tirs, nom) ? m.s.tirs[nom]! : non('tir_inconnu', 'Ce tir n’est pas à cette étape.', 'tir');
  if (t.res !== null) non('tir_regle', 'Ce tir est déjà réglé : la même commande, à la place de la première.');
  return t;
}
const nomTireur = (m: Main, id: string): string => m.s.v[id]?.nom ?? m.d?.patrouille?.nom ?? 'La patrouille';
function direCrise(m: Main, id: string, n: number, posee: string, plus: Record<string, unknown>): void {
  const v = m.v(id);
  const arme = v.crises[posee]?.arme;
  m.dit('crise', { concurrent: id, nom: v.nom, crise: n, arme: arme === undefined ? null : v.armes[arme]!.nom, ...plus });
  m.table('crise', { concurrent: id, crise: n });
}
const direGeste = (v: Concurrent, g: ReturnType<typeof planDe>[number]): string => {
  if (g.t === 'action') return ACTIONS_COURSE[g.action].nom.toLowerCase();
  if (g.t === 'crise') return `gérer « ${nomCrise(v.crises[g.crise]?.crise ?? 1).toLowerCase()} »`;
  return g.t === 'tir' ? `tirer (${v.armes[g.arme]!.nom})` : 'tirer, au choix du MJ';
};

function decider(l: LectureCourse, c: Commande, h: Hasard): Decision {
  const espace = c.espace!;
  const etat = l.etat<EtatCourse>(espace);
  const nom = c.sorte.slice(MODULE_COURSE.length + 1);
  const geste = possede(gestes, nom) ? gestes[nom] : undefined;
  if (etat === undefined || geste === undefined) return { refus: { code: 'commande_inconnue', raison: 'La course ne connaît pas ce geste.' } };
  try {
    const m = new Main(l, c, espace, etat, h);
    geste(m, c.donnees as Record<string, never>);
    return { entrees: m.entrees, ...(m.suites.length > 0 ? { suites: m.suites } : {}) };
  } catch (x) {
    if (!(x instanceof Non)) throw x;
    return { refus: { code: x.code, raison: x.raison, ...(x.champ === undefined ? {} : { champ: x.champ }) } };
  }
}

// ---- What a player may do.

/** Those of the session a competitor answers to: the ship it was copied from, and its crew. */
const aBord = (v: Concurrent): string[] => [...(v.participant === null ? [] : [v.participant]), ...Object.keys(v.equipage)];

/** A player acts for their own ship, at the moment the race waits for it, and only on what waits for them. */
function verifierJoueur(l: LectureCourse, c: Commande): boolean {
  const etat = l.etat<EtatCourse>(c.espace!);
  const { pour } = c.acteur;
  if (!etat || pour === undefined) return false;
  const d = c.donnees as { concurrent?: string; jet?: string; tir?: string };
  const jet = d.jet === undefined ? undefined : etat.jets[d.jet];
  const tir = d.tir === undefined ? undefined : etat.tirs[d.tir];
  const id = d.concurrent ?? jet?.v ?? tir?.v;
  const v = id === undefined || !possede(etat.v, id) ? undefined : etat.v[id];
  if (!v?.joueurs || !aBord(v).includes(pour)) return false;
  const par = jet?.par ?? tir?.par ?? null;
  // A roll waits for the one who tries it; the ship itself speaks for the whole crew.
  if (par !== null && pour !== par && pour !== v.participant) return false;
  const nom = c.sorte.slice(MODULE_COURSE.length + 1);
  if (nom === 'caisse') return etat.phase === 'caisses' && fileCaisses(etat, etapeDe(courseDe(l, etat.element), etat.etape))[0] === id;
  if (nom === 'route') return v.jet === null;
  if (nom === 'jeter') return etat.phase === 'jets' && v.jet === null && (c.donnees as { total?: number }).total !== undefined;
  if (nom === 'total') return jet?.total === null && jet.res === null;
  if (nom === 'tir_total') return tir?.total === null && tir.res === null;
  if (nom === 'tir_degats') return tir?.brut === null && tir.res === null;
  return etat.phase === 'actions' && etat.actif === id;
}

// ---- What the players see.

/**
 * What the table sees of the race: the stage, whose turn it is, the ranking, and the order of arrival once every roll is made. No hit
 * point, no roll, no card: those of their own ship are in `vuePour`.
 */
export const schemaVueCourse = z.strictObject({
  /** The number of the stage and how many there are; `titre` is `null` before the start. */
  etape: z.int().min(0), sur: z.int().min(0), titre: z.string().nullable(), court: z.string().nullable(),
  chauffe: z.boolean(), phase: z.enum(PHASES_COURSE), valide: z.boolean(),
  /** What the GM chose to show of it: the stage or the results; at the end, the podium or the ranking. Absent: it follows the race. */
  montre: z.enum(VOIR_COURSE).optional(),
  /** The key of the competitor who plays; `null` between turns, or when it is the patrol. */
  tour: z.string().nullable(),
  /** The general ranking, the first first. `points`: those of the warm-up during the warm-up. `couleur`: the number of its colour, the same all along the race. */
  classement: z.array(z.strictObject({ cle: z.string(), nom: z.string(), a_nous: z.boolean(), points: z.int().min(0), couleur: z.int().min(0) })),
  /** The order of arrival of the stage and what each place gives; `null` until every race roll is made, and while the GM shows the stage. */
  arrivee: z.array(z.strictObject({ cle: z.string(), gain: z.int().min(0) })).nullable(),
});
/** What the table sees of the race. */
export type VueCourse = z.infer<typeof schemaVueCourse>;

function vue(etat: EtatCourse, l: LectureCourse): VueCourse {
  const d = courseDe(l, etat.element);
  const e = etapeDe(d, etat.etape);
  return {
    etape: etat.etape, sur: d?.etapes.length ?? 0, titre: e?.titre ?? null, court: e?.court ?? null,
    chauffe: e?.drapeaux.chauffe === true, phase: etat.phase, valide: etat.valide, ...(etat.voir === undefined ? {} : { montre: montreDe(etat) }),
    tour: etat.actif !== null && possede(etat.v, etat.actif) ? etat.actif : null,
    classement: general(etat, e).map((cleV) => { const v = etat.v[cleV]!; return { cle: cleV, nom: v.nom, a_nous: v.joueurs, points: pointsDe(v, e), couleur: v.ordre }; }),
    arrivee: d && etat.phase === 'classement' && montreDe(etat) === 'resultats' ? arrivee(etat).map((cleV, i) => ({ cle: cleV, gain: gainDe(d, e, i + 1) })) : null,
  };
}

/**
 * The pictures of the players' drawing: `fond`, the one of the stage; `v.<key>`, the ship of each competitor, from the session, else
 * from its combat sheet.
 */
function images(etat: EtatCourse, l: LectureCourse): Record<string, readonly ImageVue[]> {
  const d = courseDe(l, etat.element);
  const e = etapeDe(d, etat.etape);
  const vaisseaux = l.systeme?.vaisseaux;
  return {
    fond: [...(e?.image === undefined ? [] : [{ fichier: e.image }]), { scene: e?.scene ?? null }],
    ...Object.fromEntries(Object.entries(etat.v).map(([cleV, v]) => {
      const source = d?.concurrents.find((c) => c.cle === cleV)?.source;
      const sien = v.participant ?? (source && 'participant' in source ? source.participant : null);
      const fiche = source && 'combat' in source && vaisseaux && possede(vaisseaux, source.combat) ? vaisseaux[source.combat]!.combat : null;
      return [`v.${cleV}`, [
        ...(sien === null ? [] : [{ participant: sien }]), ...(fiche?.portrait === undefined ? [] : [{ fichier: fiche.portrait }]), ...(fiche?.fiche === undefined ? [] : [{ fiche: fiche.fiche }]),
      ]];
    })),
  };
}

/** What a player reads of the ships they are aboard of. */
function vuePour(etat: EtatCourse, l: LectureCourse, tenus: readonly string[]): unknown {
  const d = courseDe(l, etat.element);
  const e = etapeDe(d, etat.etape);
  const miens = Object.entries(etat.v).filter(([, v]) => v.joueurs && aBord(v).some((k) => tenus.includes(k)));
  if (miens.length === 0) return null;
  return miens.map(([cleV, v]) => {
    const carte = carteDe(d, v.carte);
    return {
      cle: cleV, nom: v.nom, pv: v.pv, pv_max: v.pv_max, pc: v.pc, ca: caDe(v), armure: armureDe(v), route: routeDe(v, e)?.cle ?? null,
      base: baseJet(l, v), mods: modsDe(v, e), seuil: seuilChoc(v, e), jet: v.jet?.total ?? null,
      carte: carte && { nom: carte.nom, texte: carte.texte },
      crises: Object.values(v.crises).map((c) => c.crise), effets: Object.values(v.effets).map((x) => x.nom),
      // What waits for someone aboard, by the name its answer must carry (`total`, `tir_total`, `tir_degats`).
      attendus: Object.entries(etat.jets).filter(([, j]) => j.v === cleV && j.total === null && j.res === null).map(([jet, j]) => ({ jet, action: j.action, bonus: j.bonus, seuil: j.seuil })),
      tirs: Object.entries(etat.tirs).filter(([, t]) => t.v === cleV && t.res === null && (t.total === null || t.brut === null))
        .map(([tir, t]) => ({ tir, arme: t.nom, degats: t.degats, bonus: t.bonus, total: t.total !== null, brut: t.brut !== null })),
      armes: Object.entries(v.armes).map(([id, a]) => ({ id, nom: a.nom, degats: a.degats, en_etat: armesDispo(v).includes(id) })),
    };
  });
}

// ---- What the app proposes to the GM.

function propositions(l: LectureCourse, espace: string): Proposition[] {
  const etat = l.etat<EtatCourse>(espace);
  if (!etat || etat.phase === 'fin' || etat.valide) return [];
  const d = courseDe(l, etat.element);
  const e = etapeDe(d, etat.etape);
  const une = (k: string, modele: string, donnees: Record<string, unknown>, nom: string, commande: Record<string, unknown>): Proposition =>
    ({ cle: k, dit: { modele: `swn.course.${modele}`, donnees }, commande: { sorte: sorte(nom), forme: 1, donnees: commande, espace } satisfies CommandeEnvoyee });
  const out = egalites(etat).map((g) => une(`egalite.${g.initiative}`, 'a_departager', { initiative: g.initiative, noms: g.concurrents.map((k) => etat.v[k]!.nom) }, 'departager', { initiative: g.initiative }));
  if (etat.phase === 'preparation' || !e) return out;
  const { actif } = etat;
  if (etat.phase === 'actions' && actif !== null && possede(etat.v, actif)) {
    const plan = planDe(l, etat, e, actif);
    if (plan.some((g) => g.t !== 'choix')) out.push(une('conduite', 'a_conduire', { nom: etat.v[actif]!.nom, gestes: plan.map((g) => direGeste(etat.v[actif]!, g)) }, 'conduire', { concurrent: actif }));
  }
  if (etat.phase === 'actions' && actif !== null && etat.patrouille[actif]?.etat === 'pret') out.push(une('chasseur', 'a_tirer', { cible: etat.v[etat.patrouille[actif]!.cible]?.nom ?? null }, 'tir_chasseur', { chasseur: actif }));
  for (const [nom, t] of Object.entries(etat.tirs)) {
    // Only what the GM's ships fired: whom the players aimed at is theirs to say.
    if (t.res !== null || t.vise || t.total === null || etat.v[t.v]?.joueurs) continue;
    const cible = estChasseur(t.v) ? etat.patrouille[t.v]?.cible : devant(etat, e, t.v) ?? ciblesDe(etat, e, t.v, false)[0];
    if (cible === undefined || !possede(etat.v, cible)) continue;
    const { total: fait } = contreCible(etat, t, cible);
    const ca = caCible(etat, d, cible)!;
    const donnees = { cible: etat.v[cible]!.nom, total: fait, ca, perdu: prendrait(etat, t, cible) };
    out.push(fait! >= ca ? une(`tir.${nom}`, 'a_toucher', donnees, 'toucher', { tir: nom, cible }) : une(`tir.${nom}`, 'a_rater', donnees, 'rater', { tir: nom }));
  }
  if (etat.phase === 'actions' && suivantDe(etat, e) === null) out.push(une('jets', 'a_courir', {}, 'jets_lancer', {}));
  if (etat.phase === 'classement' && jetsAttendus(etat).length === 0) out.push(une('valider', 'a_valider', { etape: etat.etape }, 'valider', {}));
  return out;
}

// ---- The sentences of the journal.

const signe = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);
const liste = (l: readonly string[]): string => l.join(', ');
const NOMS_PHASE: Record<PhaseCourse, string> = { preparation: 'préparation', caisses: 'les caisses', actions: 'les actions', jets: 'les jets de course', classement: 'le classement', fin: 'l’arrivée' };
const NOMS_CHAMP: Record<string, string> = {
  points: 'points', chauffe: 'points de chauffe', pv: 'PV', pv_max: 'PV au plus', pc: 'PC', initiative: 'initiative', bonus_course: 'bonus de course',
  ca: 'CA', vitesse: 'vitesse', armure: 'armure', competence: 'compétence',
};
const NOMS_OTABLE: Record<string, string> = {
  effet: 'un effet', arme: 'une panne d’arme', fait: 'une action', contre: 'des contre-mesures défaites', malus: 'les PC à perdre', crise_prise: 'la crise acceptée',
  capteurs: 'les capteurs lus', boost: 'le boost', rocher: 'le rocher éclaté', carte: 'sa carte',
};
const ETATS_CHASSEUR: Record<string, string> = { pret: 'prêt', tire: 'a tiré', abattu: 'abattu', desactive: 'écarté' };
const nomAction = (a: string): string => (possede(ACTIONS_COURSE, a) ? ACTIONS_COURSE[a as ActionCourse].nom : possede(GENERALES_COURSE, a) ? GENERALES_COURSE[a as 'depasser' | 'crise'].nom : a);

/** What a sentence may carry; each template has its own few. */
interface DonneesDit {
  nom: string; noms: string[]; par?: string | null; membre?: string; poste: string | null; route: string; total: number | null; initiative: number;
  etape: number; titre: string; vers: PhaseCourse; ordre: string[]; classement: { nom: string; points: number }[]; arrets: string[];
  de: number | string | null; carte: string | null; effet: string; n: number | null; sur: string | null; cible: string | null; action: string; prix: number; contre?: string;
  reussi: boolean; mods: number; seuil: number | null; perdu: number | null; reste: number; obstacle: string | null; armes: string[]; vise: boolean; arme: string | null;
  ca: number | null; brut: number; quoi: string; crise: number; a_la_place?: boolean; tenez_bon?: boolean; bloques: string[]; gestes: string[]; champ: string; valeur: number;
  chasseur: string; etat: string; fin?: boolean;
}

function dire(dit: Dit, noms: Noms): string {
  const d = dit.donnees as unknown as DonneesDit;
  const qui = d.par != null && noms[d.par] !== undefined ? ` (${noms[d.par]})` : '';
  const suite = (texte: string): string => `${d.nom}${qui} : ${texte}.`;
  const contre = d.contre === undefined ? '' : ` contre ${d.contre}`;
  const chasseur = d.chasseur === undefined ? '' : `Chasseur ${d.chasseur.slice('chasseur-'.length)}`;
  switch (dit.modele.slice('swn.course.'.length)) {
    case 'engages': return `${d.noms.length > 1 ? 'Engagés' : 'Engagé'} dans la course : ${liste(d.noms)}.`;
    case 'equipage': return suite(`${noms[d.membre ?? ''] ?? 'quelqu’un'} ${d.poste === null ? 'n’a plus de poste' : `au poste ${d.poste === 'ingenierie' ? 'ingénierie' : d.poste}`}`);
    case 'route': return suite(`route « ${d.route} »`);
    case 'initiative': return suite(`initiative ${d.total}`);
    case 'departage': return `Égalité à ${d.initiative} : ${liste(d.noms)}.`;
    case 'etape': return `Étape ${d.etape} : ${d.titre}.`;
    case 'phase': return `Place à ceci : ${NOMS_PHASE[d.vers]}.`;
    case 'voir': return `Aux joueurs : ${d.fin ? (d.quoi === 'etape' ? 'le podium' : 'le classement') : d.quoi === 'etape' ? 'l’étape' : 'les résultats'}.`;
    case 'arrivee': return `Étape ${d.etape}, ordre d’arrivée : ${liste(d.ordre)}.`;
    case 'classement': return `Étape ${d.etape} validée : ${liste(d.classement.map((c) => `${c.nom} ${c.points}`))}.${d.arrets.length > 0 ? ` À l’arrêt pour réparer : ${liste(d.arrets)}.` : ''}`;
    case 'caisses': return `Les caisses, du dernier au premier : ${liste(d.noms)}.`;
    case 'caisse': return suite(d.carte === null ? `caisse, ${d.de} : manquée` : `caisse, ${d.de} : « ${d.carte} »`);
    case 'carte': return suite(`joue « ${d.carte} »${direCarte(d)}`);
    case 'carte_donnee': return suite(d.de === null ? `reçoit « ${d.carte} »` : `reçoit « ${d.carte} » ${deNom(String(d.de))}`);
    case 'tour': return `Au tour ${deNom(d.nom)}.`;
    case 'tour_chasseur': return `${chasseur} de la patrouille, sur ${d.cible}.`;
    case 'action': return suite(`${nomAction(d.action).toLowerCase()}${contre}${d.prix > 0 ? ` (−${d.prix} PC)` : ''}${d.total === null ? ', total attendu' : `, ${d.total}${d.seuil === null ? '' : ` pour ${d.seuil}`}`}`);
    case 'action_finie': return suite(`${nomAction(d.action).toLowerCase()}${contre}, ${d.reussi ? 'réussi' : 'raté'}${d.reussi || d.action === 'depasser' ? direEffet(d) : ''}`);
    case 'soutien': return suite('soutien de département, +2 PC');
    case 'devoir': return suite('accomplit son devoir, +1 PC');
    case 'jet_regle': return suite(`${nomAction(d.action).toLowerCase()}, jet réglé à la main`);
    case 'total': return suite(`${d.total} pour « ${nomAction(d.action).toLowerCase()} »`);
    case 'tir': return suite(`${d.vise ? 'tir visé' : 'tir'}, ${liste(d.armes)}`);
    case 'tir_chasseur': return `${chasseur} tire sur ${d.cible} (${d.arme}).`;
    case 'tir_total': return suite(`${d.total} pour toucher`);
    case 'tir_degats': return suite(`${d.total} de dégâts`);
    case 'touche': return `${d.nom} touche ${d.cible} : −${d.perdu} PV, il en reste ${d.reste}${d.arme === null ? '' : ` ; ${d.arme} en panne`}.`;
    case 'eclat': return `${d.nom} ${d.quoi === 'rocher' ? 'fait éclater le rocher : pas de choc à cette étape' : 'abat un chasseur de la patrouille'}.`;
    case 'rate': return suite('tir manqué');
    case 'coup': return suite(`−${d.perdu} PV, il en reste ${d.reste} (à la main)`);
    case 'crise': return suite(`${d.tenez_bon ? '« Tenez bon ! », ' : ''}${nomCrise(d.crise).toLowerCase()}${d.a_la_place ? ' à la place des dégâts' : ''}${d.arme === null ? '' : `, ${d.arme} désactivée`}`);
    case 'sans_crise': return suite(`sans crise, le coup porte : −${d.perdu} PV`);
    case 'crise_otee': return suite(`${nomCrise(d.crise).toLowerCase()} ôtée à la main`);
    case 'jets': return `Jets de course${d.noms.length > 0 ? ` du MJ : ${liste(d.noms)}` : ''}.${d.bloques.length > 0 ? ` Moteurs bloqués, pas de jet : ${liste(d.bloques)}.` : ''}`;
    case 'jet': return suite(`jet de course ${d.total}${d.seuil === null ? '' : ` (seuil ${d.seuil})`}`);
    case 'jet_et_choc': return suite(`jet de course ${d.total} (seuil ${d.seuil}), choc${d.obstacle === null ? '' : ` contre ${d.obstacle}`}, −${d.perdu} PV`);
    case 'jet_refait': return suite('jet de course à refaire');
    case 'conduite': return suite(d.gestes.length === 0 ? 'garde ses PC' : liste(d.gestes));
    case 'regle': return suite(`${NOMS_CHAMP[d.champ] ?? d.champ} ${d.valeur} (à la main)`);
    case 'ote': return suite(`${NOMS_OTABLE[d.quoi] ?? d.quoi}, ôté à la main`);
    case 'chasseur': return `${chasseur} : ${ETATS_CHASSEUR[d.etat] ?? d.etat} (à la main).`;
    case 'a_departager': return `Égalité à ${d.initiative} : ${liste(d.noms)}. Relancer ?`;
    case 'a_conduire': return suite(liste(d.gestes));
    case 'a_tirer': return `Le chasseur tire sur ${d.cible}.`;
    case 'a_toucher': return `${d.total} contre CA ${d.ca} : ${d.cible} perd ${d.perdu} PV.`;
    case 'a_rater': return `${d.total} contre CA ${d.ca} : ${d.cible} est manqué.`;
    case 'a_courir': return 'Tout le monde a joué : lancer les jets de course.';
    case 'a_valider': return `Valider l’étape ${d.etape}.`;
    default: return 'La course change.';
  }
}
const direCarte = (d: DonneesDit): string => ({
  jet: ` : ${signe(d.n ?? 0)} au jet de course`, ca: ` : CA ${signe(d.n ?? 0)}`, pc: ` : ${signe(d.n ?? 0)} PC`, reparer: ` : ${signe(d.n ?? 0)} PV`,
  brouiller: ` contre ${d.sur} : −${d.n} PC`, mine: d.sur === null ? ', perdue : personne derrière' : d.n === null ? ` contre ${d.sur}` : ` : ${d.sur} perd ${d.n} PV`,
}[d.effet] ?? '');
const direEffet = (d: DonneesDit): string => (d.n === null ? '' : ({
  depasser: ` : ${signe(d.n)} PC`, evasives: ` : CA ${signe(d.n)}`, fantome: ` : CA ${signe(d.n)}`, controle: ` : ${signe(d.n)} PV`, surcharge: ` : −${d.n} PC`, contremesures: ` : ${signe(d.n)} pour le toucher`,
}[d.action] ?? ''));

// ---- The module.

const VIDE: EtatCourse = {
  element: null, phase: 'preparation', etape: 0, valide: false, pas: 0, actif: null, joues: {}, caisses: 0, pioche: {}, defausse: {},
  patrouille: {}, v: {}, jets: {}, tirs: {}, coups: {},
};

/** The race at its birth: nobody engaged, the cards in their pile. It names those of the session it may copy or carry, and changes none. */
function naitre(l: LectureCourse, element: { cle: string; donnees: Record<string, unknown> } | null): Naissance<EtatCourse> {
  if (element === null) return { etat: VIDE, titre: null, participants: [], deja: [] };
  const d = schemaElementCourse.parse(element.donnees);
  const tas = (n: (c: Carte) => number): Record<string, number> => Object.fromEntries(d.cartes.map((c) => [c.cle, n(c)]));
  const cites = d.concurrents.flatMap((c) => [...('participant' in c.source ? [c.source.participant] : []), ...(c.ajustements?.equipiers ?? []).map((e) => e.participant)]);
  return {
    etat: { ...VIDE, element: element.cle, pioche: tas((c) => c.exemplaires ?? EXEMPLAIRES), defausse: tas(() => 0) },
    titre: d.titre, participants: [], deja: [...new Set(cites)].filter((k) => l.participant(k) !== undefined),
  };
}

function valider(brut: unknown): { etat: EtatCourse } | { erreur: { chemin: string; raison: string } } {
  const lu = schemaEtatCourse.safeParse(brut);
  if (!lu.success) return { erreur: { chemin: `/${lu.error.issues[0]!.path.map((p) => seg(String(p))).join('/')}`, raison: lu.error.issues[0]!.message } };
  // Not faults: a blow on a ship no longer engaged, a crisis that is gone, more hit points than a maximum changed by hand
  // afterwards. An undo may leave one, and an undo is never blocked; the next change of the hit points brings them back in.
  return { etat: lu.data };
}

/** The episode module of the race. */
export const course: ModuleSeance<EtatCourse, ContexteCourse> = {
  cle: MODULE_COURSE, role: 'episode', regles: REGLES, forme: FORME,
  commandes, chemins,
  /** The core starts an episode by `naitre` alone. */
  vide: () => VIDE,
  naitre: (l, element) => naitre(l, element),
  valider,
  migrer: (etat) => etat as EtatCourse,
  decider, verifierJoueur,
  participants: (etat) => [...new Set(Object.values(etat.v).flatMap(aBord))],
  vue, schemaVue: schemaVueCourse, images, vuePour,
  publie: {
    classement: {
      schema: z.array(z.strictObject({ nom: z.string(), points: z.int() })),
      lire: (etat, l) => vue(etat, l).classement.map(({ nom, points }) => ({ nom, points })),
    },
    etape: { schema: z.int().min(0), lire: (etat) => etat.etape },
  },
  dire, propositions,
};
