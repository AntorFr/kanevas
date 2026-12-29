import { z } from 'zod';

import type { Lecture } from '../../table/seance/contrat.js';
import { schemaCleParticipant } from '../../table/seance/entree.js';
import type { Fiche } from '../personnages/types.js';
import { TRAITS_ARME } from '../regles/profil-combat.js';
import { ajusterCombat, bonusArme, resoudreFicheCombat } from './combat-vaisseau.js';
import { FORME_ELEMENT_COURSE, PROFILS_CONDUITE, schemaElementCourse, type ConcurrentElement, type ElementCourse, type Etape } from './elements-course.js';
import { pointsDeCommandement, valeursEquipier, type ValeursEquipier } from './equipage-joueurs.js';
import { CLE_PJ, ficheDeSeance, type ContextePj, type EtatPj } from './pj.js';
import { MODULE_PNJ, profilEnJeu, type EtatPnj } from './pnj.js';
import { CLASSES_VAISSEAU, DEFAUT_BONUS_COURSE, bonusParDefaut, type CombatResolu } from './types-combat.js';
import { armesEnJeu, chiffres as chiffresVaisseau, equipageEnJeu, schemaPoste, type EtatVaisseau, type Poste } from './vaisseau.js';

/**
 * What a race IS (session model § 5.5): its state, and the figures read from it. Pure functions, no decision; the commands are in
 * `course.ts`, and the screens read the same functions.
 *
 * Under the same words as the space fight, the rules differ (hits, crises, posts, repairs): nothing is shared with it. A
 * competitor is a COPY: its figures are taken when it is engaged, and nothing here ever writes the entity of a ship.
 */

/** The phases of a stage, in order; `preparation` before the first one, `fin` at the arrival. */
export const PHASES_COURSE = ['preparation', 'caisses', 'actions', 'jets', 'classement', 'fin'] as const;
/** A phase of the race. */
export type PhaseCourse = (typeof PHASES_COURSE)[number];

/** The six crises of the race, by the number of the die. Their numbers have nothing to do with those of the space fight. */
export const CRISES_COURSE = {
  1: { nom: 'Perte d’armure', effet: 'armure divisée par deux' },
  2: { nom: 'Blocage moteur', effet: 'pas de jet de course, dernier de l’étape' },
  3: { nom: 'Systèmes déréglés', effet: '2 PC de moins à chaque étape' },
  4: { nom: 'Brèche de coque', effet: '2d10 sans armure si elle n’est pas gérée à la fin de l’étape suivante' },
  5: { nom: 'Dommages aux systèmes', effet: 'une arme désactivée' },
  6: { nom: 'Ciblage désaligné', effet: 'plus de tir' },
} as const;
/** The number of a crisis. */
export type NumeroCrise = keyof typeof CRISES_COURSE;
const schemaNumeroCrise = z.int().min(1).max(6);
export const nomCrise = (n: number): string => CRISES_COURSE[n as NumeroCrise].nom;

/**
 * The actions of a post in the race: what they cost in command points, their difficulty on 2d6, the post that does them.
 * `oppose`: against the comms of another ship instead of a difficulty. `niveau`: worth nothing with a skill at 0.
 */
export const ACTIONS_COURSE = {
  evasives: { nom: 'Manœuvres évasives', poste: 'passerelle', prix: 2, seuil: 9, niveau: true },
  boost: { nom: 'Booster les moteurs', poste: 'ingenierie', prix: 2, seuil: 8 },
  controle: { nom: 'Contrôle des dégâts', poste: 'ingenierie', prix: 3, seuil: 7 },
  reparations: { nom: 'Réparations d’urgence', poste: 'ingenierie', prix: 3, seuil: 8 },
  surcharge: { nom: 'Surcharge des systèmes', poste: 'comms', prix: 2, oppose: true, niveau: true },
  contremesures: { nom: 'Défaire les contre-mesures', poste: 'comms', prix: 2, oppose: true, niveau: true },
  fantome: { nom: 'Capteur fantôme', poste: 'comms', prix: 2, seuil: 9, niveau: true },
  capteurs: { nom: 'Lire les capteurs', poste: 'comms', prix: 0, seuil: 8 },
} as const satisfies Record<string, { nom: string; poste: Poste; prix: number; seuil?: number; oppose?: true; niveau?: true }>;
/** An action of a post. */
export type ActionCourse = keyof typeof ACTIONS_COURSE;
export const CLES_ACTION = Object.keys(ACTIONS_COURSE) as [ActionCourse, ...ActionCourse[]];
/** The two general actions that ask a roll: done in place of the post. */
export const GENERALES_COURSE = { depasser: { nom: 'Se dépasser', seuil: 9 }, crise: { nom: 'Gérer une crise', seuil: 10 } } as const;
/** What a shot costs: one weapon, an aimed one, every weapon. */
export const PRIX_TIR = { simple: 2, vise: 3, toutes: 3 } as const;
/** What a rock is worth as a target, and what an aimed shot or a clumsy weapon costs to hit. */
export const CA_ROCHER = 16;
export const MALUS_VISE = -4;
export const MALUS_PEU_MANIABLE = -4;
/** What a boost gives to the race roll and adds to the shock of an obstacle; what being blind costs. */
export const BONUS_BOOST = 2;
export const CHOC_BOOST = 4;
export const MALUS_AVEUGLE = -2;
export const MALUS_ERUPTION = -2;

const possede = (o: object, cle: string): boolean => Object.hasOwn(o, cle);

// ---- The state.

const cleCourte = z.string().min(1).max(64);
const nomTire = z.string().min(1).max(64);
/** The key of a competitor, or of a fighter of the patrol. */
export const MOTIF_CHASSEUR = /^chasseur-[1-9][0-9]*$/;
export const estChasseur = (cle: string): boolean => MOTIF_CHASSEUR.test(cle);

/** A weapon, copied. `bonus`: to hit; `null`: the one of who fires. */
const schemaArmeCourse = z.strictObject({ nom: z.string(), degats: z.string(), perforant: z.int().min(0), traits: z.array(z.string()), bonus: z.int().nullable(), ordre: z.int().min(0) });
/** A weapon of a competitor. */
export type ArmeCourse = z.infer<typeof schemaArmeCourse>;

/** Something done at this stage, by whom: `par` is `null` for a crew taken as a whole. `general`: in place of the post. */
const schemaFait = z.strictObject({ cle: nomTire, action: z.string(), poste: z.union([schemaPoste, z.literal('general')]), par: schemaCleParticipant.nullable() });
/** Something done at this stage. */
export type Fait = z.infer<typeof schemaFait>;

/** What a competitor has done and gained AT THIS STAGE: laid whole at each start. */
const schemaManche = z.strictObject({
  /** `null`: not tried. */
  boost: z.boolean().nullable(),
  /** The die of the crate; `null`: not rolled. */
  d6: z.int().nullable(),
  rocher: z.boolean(),
  capteurs: z.boolean().nullable(),
  /** One crisis in place of a blow per stage; « Tenez bon ! » gives one more. */
  crise_prise: z.boolean(),
  tenez_bon: z.boolean(),
  /** To hit each of these, its countermeasures being undone. */
  contre: z.record(cleCourte, z.int()),
  faits: z.array(schemaFait),
});
/** The stage of a competitor. */
export type Manche = z.infer<typeof schemaManche>;
export const mancheNeuve = (): Manche => ({ boost: null, d6: null, rocher: false, capteurs: null, crise_prise: false, tenez_bon: false, contre: {}, faits: [] });

/** A competitor: the figures it was engaged with, then what the race made of it. */
export const schemaConcurrent = z.strictObject({
  nom: z.string().min(1), ordre: z.int().min(0),
  /** Whether the players fly it. */
  joueurs: z.boolean(),
  /** The ship of the session it was copied from: read once, never written. */
  participant: schemaCleParticipant.nullable(),
  // The copied figures; `null`: said by who is aboard.
  classe: z.enum(CLASSES_VAISSEAU), ca: z.int(), vitesse: z.int(), armure: z.int().min(0),
  competence: z.int().nullable(), reparation: z.int().min(0).nullable(), pc_tour: z.int().min(0).nullable(), bonus_initiative: z.int().nullable(),
  armes: z.record(z.string().min(1), schemaArmeCourse),
  /** Added to its race rolls, and to nothing else (§ 5.5). */
  bonus_course: z.int(),
  conduite: z.strictObject({ profil: z.enum(PROFILS_CONDUITE).nullable(), seul: z.boolean(), route: z.string().nullable() }),
  equipage: z.record(schemaCleParticipant, z.strictObject({ postes: z.array(schemaPoste), capitaine_stellaire: z.boolean().nullable() })),
  // What the race made of it.
  points: z.int().min(0), chauffe: z.int().min(0),
  pv: z.int().min(0), pv_max: z.int().min(1), pc: z.int().min(0),
  initiative: z.int().nullable(),
  /** The rank settled among those of a same initiative: void as soon as that initiative changes. */
  egal: z.strictObject({ i: z.int(), n: z.int().min(0) }).nullable(),
  carte: z.string().nullable(),
  /** By drawn name. `age`: the stages a breach was left open; `arme`: the weapon it disabled; `pc`: what it took at once; `tenu`: « Tenez bon ! ». */
  crises: z.record(nomTire, z.strictObject({ crise: schemaNumeroCrise, age: z.int().min(0).optional(), arme: z.string().optional(), pc: z.int().min(0).optional(), tenu: z.literal(true).optional() })),
  /** The weapons put out by an aimed shot. */
  armes_touchees: z.array(z.string()),
  controles: z.int().min(0),
  /** Command points it will lack at the next stage. */
  malus: z.int().min(0),
  /** By drawn name. `tour`: until its next turn; `etape`: until the end of the stage. */
  effets: z.record(nomTire, z.strictObject({ source: z.string(), nom: z.string(), ca: z.int(), jet: z.int(), duree: z.enum(['tour', 'etape']), etape: z.int() })),
  route: z.string().nullable(),
  /** Its race roll: what was said (2d6 and its base), what the stage adds, both, and the total under which it hits something. */
  jet: z.strictObject({ nom: nomTire, saisi: z.int(), mods: z.int(), total: z.int(), seuil: z.int().nullable() }).nullable(),
  choc: z.strictObject({ brut: z.int(), net: z.int(), coup: nomTire }).nullable(),
  manche: schemaManche,
});
/** A competitor of the race. */
export type Concurrent = z.infer<typeof schemaConcurrent>;

/** A roll of an action. `res`: how it ended, `null` while a total or a choice is missing. */
export const schemaJetCourse = z.strictObject({
  v: cleCourte, par: schemaCleParticipant.nullable(),
  action: z.enum([...CLES_ACTION, 'depasser', 'crise']),
  /** `null`: the sheet does not say; the total said holds it. */
  bonus: z.int().nullable(), niveau: z.int().min(0),
  seuil: z.int().nullable(), total: z.int().nullable(),
  contre: cleCourte.nullable(), bonus_contre: z.int().nullable(), total_contre: z.int().nullable(),
  crise: nomTire.nullable(),
  res: z.enum(['fait', 'rate']).nullable(),
});
/** A roll of an action. */
export type JetCourse = z.infer<typeof schemaJetCourse>;

/** A shot. The second values are those of a weapon that rolls twice against a small target. */
export const schemaTirCourse = z.strictObject({
  v: cleCourte, par: schemaCleParticipant.nullable(),
  arme: z.string().nullable(), nom: z.string(), degats: z.string(), perforant: z.int().min(0), traits: z.array(z.string()),
  bonus: z.int().nullable(), mods: z.int(), vise: z.boolean(),
  total: z.int().nullable(), total_2: z.int().nullable(), brut: z.int().min(0).nullable(), brut_2: z.int().min(0).nullable(),
  /** `sur: null`: missed. `coup`: the blow a ship took. */
  res: z.strictObject({ sur: cleCourte.nullable(), coup: nomTire.nullable() }).nullable(),
});
/** A shot. */
export type TirCourse = z.infer<typeof schemaTirCourse>;

/**
 * A blow on a ship, whatever it comes from. `du`: owed, taken when the stage is validated (the standing start). `perdu`: the hit
 * points it really took; 0 once a crisis stands in its place (`crise`, its name).
 */
export const schemaCoupCourse = z.strictObject({
  sur: cleCourte, de: z.enum(['tir', 'choc', 'mine', 'depart', 'main']), tir: nomTire.nullable(),
  brut: z.int(), net: z.int().min(0), perdu: z.int().min(0), du: z.boolean(),
  arme: z.string().nullable(), crise: nomTire.nullable(),
});
/** A blow. */
export type CoupCourse = z.infer<typeof schemaCoupCourse>;

/** What the players' screen shows of a race: the stage (at the end, the podium), or the results (at the end, the ranking). */
export const VOIR_COURSE = ['etape', 'resultats'] as const;
/** What the players' screen shows of a race. */
export type VoirCourse = (typeof VOIR_COURSE)[number];

/** The state of a race, shape 1. */
export const schemaEtatCourse = z.strictObject({
  /** The key of its element; `null`: improvised, with no stage to run. */
  element: z.string().nullable(),
  phase: z.enum(PHASES_COURSE),
  /** The stage in play, from 1; 0 before the first. */
  etape: z.int().min(0),
  /** Whether the points of the stage are counted. */
  valide: z.boolean(),
  /** One more at each turn: a second tap on « next » is refused. */
  pas: z.int().min(0),
  actif: cleCourte.nullable(),
  joues: z.record(cleCourte, z.literal(true)),
  caisses: z.int().min(0),
  /** How many of each card are left to draw, and have been played. No order: a card is drawn when it is picked up. */
  pioche: z.record(cleCourte, z.int().min(0)),
  defausse: z.record(cleCourte, z.int().min(0)),
  patrouille: z.record(z.string().regex(MOTIF_CHASSEUR), z.strictObject({ cible: cleCourte, etat: z.enum(['pret', 'tire', 'abattu', 'desactive']) })),
  v: z.record(cleCourte, schemaConcurrent),
  jets: z.record(nomTire, schemaJetCourse),
  tirs: z.record(nomTire, schemaTirCourse),
  coups: z.record(nomTire, schemaCoupCourse),
  /** What the GM chose for the players' screen at this stage; absent, it follows the race (`montreDe`). */
  voir: z.enum(VOIR_COURSE).optional(),
});
/** The state of a race. */
export type EtatCourse = z.infer<typeof schemaEtatCourse>;

// ---- What the tool hands, and the element.

/**
 * The part of the context of the tool the race reads: the starts of the ships by the key of their combat sheet, the same share
 * the fight in space is born of (`vaisseaux`). Only their resolved figures are read: this file computes no design.
 */
export interface ContexteCourse extends Partial<ContextePj> { vaisseaux?: Readonly<Record<string, { combat: CombatResolu }>> }
export type LectureCourse = Lecture<ContexteCourse>;

const lus = new WeakMap<object, ElementCourse>();
/** The race as prepared, or `null`: improvised, or gone from the preparation. */
export function courseDe(l: LectureCourse, cle: string | null): ElementCourse | null {
  const e = cle === null ? undefined : l.element(cle);
  if (!e || e.forme !== FORME_ELEMENT_COURSE) return null;
  const deja = lus.get(e.donnees);
  if (deja) return deja;
  const lu = schemaElementCourse.safeParse(e.donnees);
  if (!lu.success) return null;
  lus.set(e.donnees, lu.data);
  return lu.data;
}
/** Whether there are results to show: an arrival, or the end. */
export const aDesResultats = ({ phase }: Pick<EtatCourse, 'phase'>): boolean => phase === 'classement' || phase === 'fin';
/** What the players' screen shows now: what the GM chose, else the arrival as soon as there is one, and the podium at the end. */
export const montreDe = (etat: Pick<EtatCourse, 'phase' | 'voir'>): VoirCourse => (aDesResultats(etat) ? etat.voir ?? (etat.phase === 'fin' ? 'etape' : 'resultats') : 'etape');
/** A stage by its number, from 1. */
export const etapeDe = (d: ElementCourse | null, n: number): Etape | null => d?.etapes[n - 1] ?? null;

// ---- A competitor is engaged: its figures are copied.

/** What a competitor is engaged with, or why it cannot be. Reads the ship of the session once; never writes it. */
export function engagerConcurrent(l: LectureCourse, c: ConcurrentElement, ordre: number): { v: Concurrent } | { raison: string } {
  const a = c.ajustements ?? {};
  const base = {
    nom: c.nom, ordre, bonus_course: c.bonus_course ?? DEFAUT_BONUS_COURSE, reparation: c.reparation ?? null,
    conduite: { profil: c.profil ?? null, seul: c.seul === true, route: c.route ?? null },
    points: 0, chauffe: 0, pc: 0, initiative: null, egal: null, carte: null, crises: {}, controles: 0, malus: 0, effets: {},
    route: null, jet: null, choc: null, manche: mancheNeuve(),
  };
  const equipiers = (a.equipiers ?? []).map((e) => [e.participant, { postes: e.postes as Poste[], capitaine_stellaire: e.capitaine_stellaire ?? null }] as const);
  if ('participant' in c.source) {
    const cle = c.source.participant;
    const e = l.etat<EtatVaisseau>(`entite:${cle}`);
    if (!e || l.participant(cle)?.genre !== 'swn/vaisseau') return { raison: `« ${c.nom} » n’est pas un vaisseau de la séance.` };
    const f = chiffresVaisseau(e);
    if (f.vitesse === null) return { raison: `« ${c.nom} » n’avance pas.` };
    const armes = armesEnJeu(e).filter((x) => x.gardee && x.etat !== 'detruit' && x.degats.trim() !== '');
    return { v: {
      ...base, joueurs: c.a_nous ?? e.camp === 'joueurs', participant: cle,
      classe: e.combat.classe, ca: f.ca, vitesse: f.vitesse, armure: f.armure, pv: f.pv, pv_max: f.pv_max,
      competence: a.competence ?? f.competence, pc_tour: a.pc ?? f.pc, bonus_initiative: a.initiative ?? f.initiative,
      armes: Object.fromEntries(armes.map((x, i) => [x.id, { nom: x.nom, degats: x.degats, perforant: x.perforant, traits: x.traits, bonus: a.bonus?.[x.cle] ?? x.bonus, ordre: i }])),
      armes_touchees: armes.filter((x) => x.etat === 'desactive').map((x) => x.id),
      equipage: equipiers.length > 0 ? Object.fromEntries(equipiers)
        : Object.fromEntries(equipageEnJeu(e).map((m) => [m.participant, { postes: m.postes, capitaine_stellaire: m.capitaine_stellaire }])),
    } };
  }
  const brut = 'combat' in c.source
    ? (l.systeme?.vaisseaux && possede(l.systeme.vaisseaux, c.source.combat) ? l.systeme.vaisseaux[c.source.combat]!.combat : null)
    : resoudreFicheCombat(c.source.libre).combat;
  if (!brut) return { raison: `La fiche de combat de « ${c.nom} » n’est pas dans la séance.` };
  const { combat } = ajusterCombat(brut, a);
  if (combat.vitesse === null) return { raison: `« ${c.nom} » n’avance pas.` };
  const pnj = combat.equipage.genre === 'pnj' && equipiers.length === 0 ? combat.equipage : null;
  const armes = combat.armes.filter((x) => x.degats.trim() !== '');
  return { v: {
    ...base, joueurs: c.a_nous ?? (combat.equipage.genre === 'joueurs' || equipiers.length > 0), participant: null,
    classe: combat.classe, ca: combat.ca, vitesse: combat.vitesse, armure: combat.armure, pv: combat.pv, pv_max: combat.pv,
    competence: pnj?.competence ?? null, pc_tour: pnj?.pc ?? a.pc ?? null, bonus_initiative: pnj ? pnj.initiative ?? 0 : a.initiative ?? null,
    armes: Object.fromEntries(armes.map((x, i) => [x.id, { nom: x.nom, degats: x.degats, perforant: x.perforant, traits: x.traits, bonus: pnj ? bonusArme(pnj, x.cle) : a.bonus?.[x.cle] ?? null, ordre: i }])),
    armes_touchees: [], equipage: Object.fromEntries(equipiers),
  } };
}

// ---- The figures of a competitor.

const somme = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0);
/** Its AC, its effects counted. */
export const caDe = (v: Concurrent): number => v.ca + somme(Object.values(v.effets).map((e) => e.ca));
export const crisesDe = (v: Concurrent, n: NumeroCrise): string[] => Object.keys(v.crises).filter((k) => v.crises[k]!.crise === n);
/** Its armour: each loss of armour halves it. */
export const armureDe = (v: Concurrent): number => crisesDe(v, 1).reduce((a) => Math.floor(a / 2), v.armure);
/** The weapons it can fire, by id, in order. */
export const armesDispo = (v: Concurrent): string[] => {
  const hors = new Set([...v.armes_touchees, ...Object.values(v.crises).flatMap((c) => c.arme ?? [])]);
  return Object.keys(v.armes).filter((id) => !hors.has(id)).sort((a, b) => v.armes[a]!.ordre - v.armes[b]!.ordre);
};
/** The weapons that no longer fire, by id. */
export const armesEnPanne = (v: Concurrent): string[] => { const d = armesDispo(v); return Object.keys(v.armes).filter((id) => !d.includes(id)); };
/** What one repair gives back. */
export const repareDe = (v: Concurrent, niveau: number): number => (v.reparation ?? (v.competence === null ? niveau : Math.max(0, v.competence))) * 3;
/** Those who hold a post, in the order they came: several may. */
export const titulaires = (v: Concurrent, poste: Poste): string[] => Object.keys(v.equipage).filter((k) => v.equipage[k]!.postes.includes(poste));
/** What someone aboard did at this stage: the post they are bound to, or a general action, which takes their whole stage. */
export const aAgi = (v: Concurrent, par: string): Fait['poste'] | null => v.manche.faits.find((f) => f.par === par)?.poste ?? null;
/** The command points it starts a stage with. */
export function pcDepart(v: Concurrent, e: Etape | null): number {
  const tour = v.pc_tour ?? pointsDeCommandement(Object.values(v.equipage).map((m) => ({ postes: m.postes, capitaine_stellaire: m.capitaine_stellaire === true })));
  return Math.max(0, tour - 2 * crisesDe(v, 3).length - v.malus - (e?.drapeaux.eruption && !v.joueurs ? 2 : 0));
}

/** The sheet of a player character aboard, or `null` for anyone else, and for one whose sheet cannot be computed. */
function fichePj(l: LectureCourse, cle: string): Fiche | null {
  const etat = l.participant(cle)?.genre === CLE_PJ ? l.etat<EtatPj>(`entite:${cle}`) : undefined;
  const { personnages } = l.systeme ?? {};
  const fiche = etat && personnages && typeof personnages.catalogue === 'object' ? ficheDeSeance(etat, { personnages }) : null;
  return fiche?.pv ? fiche : null;
}
const valeursPj = (l: LectureCourse, cle: string): ValeursEquipier | null => { const f = fichePj(l, cle); return f && valeursEquipier(f); };
const competencePnj = (l: LectureCourse, cle: string): number | null => {
  const etat = l.participant(cle)?.genre === MODULE_PNJ ? l.etat<EtatPnj>(`entite:${cle}`) : undefined;
  return etat ? profilEnJeu(etat).competence : null;
};
/** What a roll is made with: the bonus on 2d6 (`null`: nobody knows it, the total said holds it), and the level its effect counts. */
export interface Valeur { bonus: number | null; niveau: number }
/** What someone, or the crew as a whole (`par: null`), is worth at a post. */
export function valeurAuPoste(l: LectureCourse, v: Concurrent, par: string | null, poste: Poste): Valeur {
  const pj = par === null ? null : valeursPj(l, par)?.postes[poste] ?? null;
  if (pj) return { bonus: pj.test, niveau: Math.max(0, pj.niveau ?? 0) };
  const n = par === null ? v.competence : competencePnj(l, par);
  return { bonus: n, niveau: Math.max(0, n ?? 0) };
}
/** What a general action is rolled with: the skill and the attribute named, or the best ones of who does it. */
export function valeurLibre(l: LectureCourse, v: Concurrent, par: string | null, competence?: string, attribut?: string): Valeur {
  const fiche = par === null ? null : fichePj(l, par);
  if (!fiche) return valeurAuPoste(l, v, par, 'passerelle');
  const toutes = (Array.isArray(fiche.competences) ? fiche.competences : []) as { cle: string; niveau?: number | null }[];
  const niveau = competence === undefined ? Math.max(-1, ...toutes.map((c) => c.niveau ?? -1)) : toutes.find((c) => c.cle === competence)?.niveau ?? -1;
  const mods = (fiche.mods ?? {}) as Record<string, number>;
  return { bonus: niveau + (attribut === undefined ? Math.max(0, ...Object.values(mods)) : mods[attribut] ?? 0), niveau: Math.max(0, niveau) };
}
/** To hit with a weapon: the weapon's own bonus, else that of who fires. */
export function bonusToucher(l: LectureCourse, v: Concurrent, par: string | null, arme: ArmeCourse): number | null {
  const n = par === null ? v.competence : competencePnj(l, par);
  return (par === null ? undefined : valeursPj(l, par)?.toucher) ?? arme.bonus ?? (n === null ? null : bonusParDefaut(n));
}
/** Added to 1d8 for the order of play. */
export function bonusInitiative(l: LectureCourse, v: Concurrent): number {
  const pilote = titulaires(v, 'passerelle')[0];
  return v.bonus_initiative ?? (pilote === undefined ? undefined : valeursPj(l, pilote)?.initiative) ?? 0;
}
/**
 * The base of the race roll (§ 5.5): the skill of the pilot, the speed, `bonus_course`. Never stored: always computed again.
 * `null`: nobody says the skill, the total said holds the whole base.
 */
export function baseJet(l: LectureCourse, v: Concurrent): number | null {
  const pilote = v.competence === null ? titulaires(v, 'passerelle')[0] ?? null : null;
  const { bonus } = valeurAuPoste(l, v, pilote, 'passerelle');
  return bonus === null ? null : bonus + v.vitesse + v.bonus_course;
}

// ---- The race.

const champion = (v: Concurrent): boolean => v.conduite.profil === 'champion';
/** The route it is on; the first one when the one chosen is gone. */
export const routeDe = (v: Concurrent, e: Etape | null) => e?.routes.find((r) => r.cle === v.route) ?? e?.routes[0] ?? null;
/** What the stage adds to its race roll, one by one: the total said does not hold them. */
export function modsDe(v: Concurrent, e: Etape | null): { de: string; n: number }[] {
  const route = routeDe(v, e);
  return [
    ...(v.manche.boost === true ? [{ de: 'boost', n: BONUS_BOOST }] : []),
    ...(route && route.bonus !== 0 ? [{ de: 'route', n: route.bonus }] : []),
    ...Object.values(v.effets).filter((x) => x.jet !== 0).map((x) => ({ de: x.nom, n: x.jet })),
    ...(e?.drapeaux.aveugle && !champion(v) && v.manche.capteurs !== true ? [{ de: 'à l’aveugle', n: MALUS_AVEUGLE }] : []),
  ];
}
/** The total under which it hits something; `null`: its route is clear, or it has blown the rock up. */
export function seuilChoc(v: Concurrent, e: Etape | null): number | null {
  const choc = routeDe(v, e)?.choc;
  if (choc === undefined || v.manche.rocher) return null;
  return choc + (e?.obstacle !== undefined && v.manche.boost === true ? CHOC_BOOST : 0);
}
/** Its engines are stuck and it has not rolled: it makes no race roll and comes last. */
export const estBloque = (v: Concurrent): boolean => v.jet === null && crisesDe(v, 2).length > 0;

const rangEgal = (v: Concurrent): number => (v.egal !== null && v.egal.i === (v.initiative ?? 0) ? v.egal.n : 999);
/** The order of those who are even on everything else: initiative, the rank settled, the players first, the order of the element. */
const departage = (a: Concurrent, b: Concurrent): number =>
  (b.initiative ?? 0) - (a.initiative ?? 0) || rangEgal(a) - rangEgal(b) || Number(b.joueurs) - Number(a.joueurs) || a.ordre - b.ordre;
const trier = (etat: EtatCourse, f: (a: Concurrent, b: Concurrent) => number): string[] =>
  Object.keys(etat.v).sort((a, b) => f(etat.v[a]!, etat.v[b]!) || departage(etat.v[a]!, etat.v[b]!));
/** The points shown: those of the warm-up during the warm-up. */
export const pointsDe = (v: Concurrent, e: Etape | null): number => (e?.drapeaux.chauffe ? v.chauffe : v.points);
/** The general ranking, which is also the order of play: the points, then those of the warm-up, then `departage`. */
export const general = (etat: EtatCourse, e: Etape | null): string[] =>
  trier(etat, (a, b) => (e?.drapeaux.chauffe ? 0 : b.points - a.points) || b.chauffe - a.chauffe);
/** The order of arrival of the stage, by the race rolls; those with none come last. */
export const arrivee = (etat: EtatCourse): string[] => trier(etat, (a, b) => (b.jet?.total ?? -99) - (a.jet?.total ?? -99));
/** What each place gives at this stage. */
export const gainDe = (d: ElementCourse, e: Etape | null, place: number): number => (d.bareme[place - 1] ?? 0) * (e?.drapeaux.double ? 2 : 1);
/** The ships of a same initiative that nothing separates yet, by initiative. */
export function egalites(etat: EtatCourse): { initiative: number; concurrents: string[] }[] {
  const par = new Map<number, string[]>();
  for (const [cle, v] of Object.entries(etat.v)) if (v.initiative !== null) par.set(v.initiative, [...(par.get(v.initiative) ?? []), cle]);
  return [...par].filter(([, l]) => l.length > 1 && l.some((c) => rangEgal(etat.v[c]!) === 999)).map(([initiative, concurrents]) => ({ initiative, concurrents }));
}

const resteAJouer = (etat: EtatCourse, cle: string): boolean => !possede(etat.joues, cle) && (!estChasseur(cle) || etat.patrouille[cle]?.etat === 'pret');
/** The order of play: the general ranking, then the fighters of the patrol. */
export const ordreDeJeu = (etat: EtatCourse, e: Etape | null): string[] => [...general(etat, e), ...Object.keys(etat.patrouille).sort()];
/** Who plays next: the first after the one who plays, else the first left; `null`: everyone has played. */
export function suivantDe(etat: EtatCourse, e: Etape | null): string | null {
  const ordre = ordreDeJeu(etat, e);
  const i = etat.actif === null ? -1 : ordre.indexOf(etat.actif);
  return ordre.find((c, j) => j > i && resteAJouer(etat, c)) ?? ordre.find((c) => resteAJouer(etat, c)) ?? null;
}
/** Who rolls for a crate, the last of the race first: nobody who holds a card, nobody twice. Empty when no crate is left. */
export const fileCaisses = (etat: EtatCourse, e: Etape | null): string[] =>
  (etat.caisses > 0 ? general(etat, e).reverse().filter((c) => etat.v[c]!.carte === null && etat.v[c]!.manche.d6 === null) : []);
/** Whether a ship plays after another in the order of this stage. */
export const joueApres = (etat: EtatCourse, e: Etape | null, a: string, b: string): boolean => { const o = general(etat, e); return o.indexOf(a) > o.indexOf(b); };
/** The ship just in front of it, just behind it. */
export const devant = (etat: EtatCourse, e: Etape | null, cle: string): string | null => { const o = general(etat, e); return o[o.indexOf(cle) - 1] ?? null; };
export const derriere = (etat: EtatCourse, e: Etape | null, cle: string): string | null => { const o = general(etat, e); return o[o.indexOf(cle) + 1] ?? null; };
/** Those whose race roll is still awaited. */
export const jetsAttendus = (etat: EtatCourse): string[] => Object.keys(etat.v).filter((c) => etat.v[c]!.jet === null && !estBloque(etat.v[c]!));

// ---- The shots.

/** Whether a weapon has one of the traits the rules read. */
export const aTrait = (t: { traits: readonly string[] }, trait: keyof typeof TRAITS_ARME): boolean => t.traits.includes(trait);
/** A small target: a fighter, of the patrol or in the race. */
export const estPetit = (etat: EtatCourse, cle: string): boolean => estChasseur(cle) || etat.v[cle]?.classe === 'chasseur';
/** What a shooter may aim at. An aimed shot is for a ship; a fighter hunts ships only. */
export function ciblesDe(etat: EtatCourse, e: Etape | null, tireur: string, vise: boolean): string[] {
  const vaisseaux = general(etat, e).filter((c) => c !== tireur);
  if (vise || estChasseur(tireur)) return vaisseaux;
  return [
    ...vaisseaux,
    ...Object.keys(etat.patrouille).filter((k) => ['pret', 'tire'].includes(etat.patrouille[k]!.etat)).sort(),
    ...(e?.drapeaux.rocher && etat.v[tireur]?.manche.rocher === false ? ['rocher'] : []),
  ];
}
/** The AC of a target. */
export const caCible = (etat: EtatCourse, d: ElementCourse | null, cle: string): number | null =>
  (cle === 'rocher' ? CA_ROCHER : estChasseur(cle) ? d?.patrouille?.ca ?? null : etat.v[cle] ? caDe(etat.v[cle]!) : null);
/** What a shot makes against one target: its total to hit, its damage as rolled. The total holds neither until a target is named. */
export function contreCible(etat: EtatCourse, t: TirCourse, cle: string): { total: number | null; brut: number | null } {
  const petit = estPetit(etat, cle);
  const deux = petit && aTrait(t, 'flak');
  const meilleur = (a: number | null, b: number | null): number | null => (deux && a !== null && b !== null ? Math.max(a, b) : a);
  const plus = (etat.v[t.v]?.manche.contre[cle] ?? 0) + (petit && aTrait(t, 'peu_maniable') ? MALUS_PEU_MANIABLE : 0);
  const total = meilleur(t.total, t.total_2);
  return { total: total === null ? null : total + plus, brut: meilleur(t.brut, t.brut_2) };
}
/** What goes through the armour (§ 5.5): an aimed shot does half its damage, rounded UP, before the armour, less what is pierced. */
export const degatsNets = (brut: number, armure: number, perforant: number, vise: boolean): number =>
  Math.max(0, Math.ceil(brut / (vise ? 2 : 1)) - Math.max(0, armure - perforant));
/** The hit points a shot would take from a ship. */
export function prendrait(etat: EtatCourse, t: TirCourse, cle: string): number | null {
  const { brut } = contreCible(etat, t, cle);
  const v = etat.v[cle];
  return brut === null || !v ? null : degatsNets(brut, armureDe(v), t.perforant, t.vise);
}

// ---- What is closed, and why.

/** Why something cannot be done now; `null`: it can. */
export type Fermeture = { code: string; raison: string } | null;
const fermer = (code: string, raison: string): Fermeture => ({ code, raison });

/** Whether someone may act: at a post they hold, and only one post per stage; a general action takes the whole stage. */
export function fermePersonne(l: LectureCourse, v: Concurrent, par: string | null, poste: Fait['poste']): Fermeture {
  if (par === null) return v.conduite.seul && poste !== 'general' && v.manche.faits.some((f) => f.poste === 'general') ? fermer('action_generale', 'Action générale faite.') : null;
  const nom = l.participant(par)?.nom ?? 'Cette personne';
  if (!possede(v.equipage, par)) return fermer('pas_a_bord', `${nom} n’est pas à bord.`);
  if (poste !== 'general' && !v.equipage[par]!.postes.includes(poste)) return fermer('pas_a_ce_poste', `${nom} ne tient pas ce poste.`);
  const agi = aAgi(v, par);
  return agi !== null && (agi !== poste || agi === 'general') ? fermer('a_deja_agi', `${nom} a déjà agi ailleurs à cette étape.`) : null;
}
const fermePc = (v: Concurrent, prix: number): Fermeture => (v.pc < prix ? fermer('pc_insuffisants', `Il manque ${prix - v.pc} PC.`) : null);
const fait = (v: Concurrent, action: string): boolean => v.manche.faits.some((f) => f.action === action);

/** Why an action is closed for a ship, in the order the button says it. */
export function fermeAction(l: LectureCourse, etat: EtatCourse, e: Etape | null, cle: string, action: ActionCourse, par: string | null): Fermeture {
  const v = etat.v[cle]!;
  const a = ACTIONS_COURSE[action];
  const qui = fermePersonne(l, v, par, a.poste);
  if (qui) return qui;
  if ('niveau' in a) {
    const { bonus, niveau } = valeurAuPoste(l, v, par, a.poste);
    if (bonus !== null && niveau === 0) return fermer('sans_effet', 'Sans effet à ce niveau de compétence.');
  }
  switch (action) {
    case 'boost':
      if (crisesDe(v, 2).length > 0) return fermer('moteurs_bloques', 'Moteurs bloqués.');
      if (v.manche.boost !== null || fait(v, 'boost')) return fermer('deja_fait', v.manche.boost ? 'Moteurs déjà boostés.' : 'Déjà tenté à cette étape.');
      break;
    case 'evasives': case 'fantome': if (fait(v, action)) return fermer('deja_fait', 'Déjà fait à cette étape.'); break;
    case 'controle': if (v.pv >= v.pv_max) return fermer('aucun_degat', 'Aucun dégât.'); break;
    case 'reparations': if (armesEnPanne(v).length === 0) return fermer('rien_en_panne', 'Aucun système en panne.'); break;
    case 'capteurs':
      if (!e?.drapeaux.aveugle || champion(v)) return fermer('sans_effet', 'Rien ne gêne ses capteurs.');
      if (v.manche.capteurs !== null || fait(v, 'capteurs')) return fermer('deja_fait', v.manche.capteurs ? 'Capteurs déjà lus.' : 'Déjà tenté à cette étape.');
      break;
    default:
  }
  return fermePc(v, a.prix);
}
/** Why a ship cannot fire. */
export function fermeTir(l: LectureCourse, v: Concurrent, par: string | null, mode: keyof typeof PRIX_TIR): Fermeture {
  const qui = fermePersonne(l, v, par, 'artillerie');
  if (qui) return qui;
  if (crisesDe(v, 6).length > 0) return fermer('ciblage_desaligne', 'Ciblage désaligné.');
  const n = armesDispo(v).length;
  if (n === 0) return fermer('sans_arme', 'Plus d’arme en état.');
  if (mode === 'toutes' && n < 2) return fermer('une_seule_arme', 'Une seule arme en état.');
  return fermePc(v, PRIX_TIR[mode]);
}
/** Why the captain cannot say « Tenez bon ! ». */
export function fermeTenezBon(l: LectureCourse, v: Concurrent): Fermeture {
  if (!v.joueurs) return fermer('pas_aux_joueurs', 'Ce vaisseau n’est pas aux joueurs.');
  if (v.manche.tenez_bon) return fermer('deja_fait', 'Déjà dit à cette étape.');
  const capitaine = titulaires(v, 'capitaine')[0];
  return capitaine === undefined ? fermer('sans_capitaine', 'Personne au poste de capitaine.') : fermePersonne(l, v, capitaine, 'capitaine');
}

// ---- How a ship of the GM flies.

/** One thing a ship of the GM would do. `choix`: it would fire, and the GM says with which weapon. */
export type Geste = { t: 'action'; action: ActionCourse } | { t: 'crise'; crise: string } | { t: 'tir'; arme: string } | { t: 'choix' };

/** What its way of flying makes a ship of the GM do at this stage, in order; empty once it has acted. */
export function planDe(l: LectureCourse, etat: EtatCourse, e: Etape | null, cle: string): Geste[] {
  const v = etat.v[cle]!;
  if (v.joueurs || v.manche.faits.length > 0) return [];
  const out: Geste[] = [];
  let { pc } = v;
  const { profil, seul } = v.conduite;
  const bloque = crisesDe(v, 2).length > 0;
  const boost = !(profil === 'favori' && e?.obstacle !== undefined) && !bloque;
  const paie = (action: ActionCourse): void => {
    const { prix } = ACTIONS_COURSE[action];
    if (pc < prix || fermeAction(l, etat, e, cle, action, null)) return;
    pc -= prix;
    out.push({ t: 'action', action });
  };
  const crises = Object.keys(v.crises);
  if (seul) {
    const urgence = v.pv <= 0 && pc >= ACTIONS_COURSE.controle.prix;
    const crise = [...crisesDe(v, 2), ...crisesDe(v, 4)][0] ?? (boost && pc >= ACTIONS_COURSE.boost.prix ? undefined : crises[0]);
    if (!urgence && crise !== undefined) return [{ t: 'crise', crise }];
    if (urgence) paie('controle');
    if (boost) paie('boost');
    if (!urgence) paie('controle');
    if (!bloque) paie('evasives');
    paie('fantome');
    return out;
  }
  const tireur = profil === 'champion' || profil === 'brute';
  const armes = armesDispo(v);
  if (crises[0] !== undefined) out.push({ t: 'crise', crise: crises[0] });
  if (tireur && armes.length === 0 && v.armes_touchees.length > 0) paie('reparations');
  if (boost) paie('boost');
  if (tireur && !fermeTir(l, v, null, 'simple') && devant(etat, e, cle) !== null && pc >= PRIX_TIR.simple) out.push(profil === 'brute' && armes.length > 1 ? { t: 'choix' } : { t: 'tir', arme: armes[0]! });
  return out;
}
