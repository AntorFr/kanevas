import { z } from 'zod';

import {
  refParticipant, type Commande, type CommandeEnvoyee, type Decision, type DefCommande, type ElementLu, type EntreeDecidee, type Hasard, type Lecture,
  type ModuleSeance, type Naissance, type Noms, type ParticipantNe, type Proposition,
} from '../../table/seance/contrat.js';
import { appliquerEcart, type Ecart } from '../../table/seance/ecarts.js';
import {
  CLE_PARTICIPANT_MAX, MODULE_SOCLE, MOTIF_CLE_PARTICIPANT, MOTIF_FORMULE, MOTIF_NOM_TIRE, VUES_PARTICIPANT, type Dit, type Jet, type Mesure, type PartLue,
  type VueParticipant,
} from '../../table/seance/entree.js';
import type { EtatFil } from '../../table/seance/types-fil.js';
import { analyserDes, lancer } from '../personnages/des.js';
import { resoudreFicheCombat } from './combat-vaisseau.js';
import {
  schemaElementEngagement, schemaLigneEngagement, verifierLigneEngagement, type InstallationEngagement, type LigneEngagement,
} from './elements-espace.js';
import {
  aNous, aSeme, ACTIONS, ACTIONS_AGIR, armesDe, auPoste, batTous, bonusDeTir, bonusInitiative, brutContre, campDe, Combat, conclure, contreTous, cout, crisesEchues, CRISE_BRECHE,
  CRISE_EQUIPAGE, CRISE_SYSTEME, CRISES, DIFFICULTE_CRISE, DIFFICULTE_DEPASSER, desDeBreche, difficulte, enJeu, estInstallation, FUITE_MAX, horsJeu, initiative, MALUS_VISE,
  meneParJoueurs, ordre, pcDepart, prendrait, prochain, refusAction, refusCrise, refusMembre, refusTenezBon, reparables, reparationParNiveau, sansEffet,
  schemaEtatEspace, totalDe, valeurAuPoste, valeurDAction, valeurLibre, visables,
  type Action, type ActionJet, type Combattant, type EtatEspace, type JetEspace, type NumeroCrise, type Raison, type TirEspace,
} from './espace-regles.js';
import { CLE_PJ } from './pj.js';
import { bonusParDefaut, type AjustementsCombat } from './types-combat.js';
import {
  BORNES_MOTEURS, coqueBougee, ecartCoque, ecartsAjustements, ecartSystemeTouche, ID_MOTEURS, MODULE_VAISSEAU, nomSysteme, schemaPoste, vaisseau,
  type AmorceVaisseau, type EtatSysteme, type EtatVaisseau, type Poste,
} from './vaisseau.js';

/**
 * The space fight (session model § 5.4): the episode module `swn/espace`. The rules are in `espace-regles.ts`; here they become
 * commands, entries, deltas and sentences.
 *
 * Three principles hold everywhere. The app compares and applies a roll by itself, and hands over to the GM when it cannot
 * tell; it never judges a shot. A conclusion is always an entry OF ITS OWN, daughter of what caused it: « change » is the
 * same command sent again with `remplace`. The fields of a turn are laid by value when it begins, so undoing an action of a
 * turn already over gives nothing back to the present one.
 */

/** The key of this session module. */
export const MODULE_ESPACE = 'swn/espace';
const REGLES = 1;
const FORME = 1;

/** What the tool hands these rules, besides what the characters and the NPCs read: the starts of the ships, by the key of their combat sheet. */
export interface ContexteEspace { vaisseaux?: Readonly<Record<string, AmorceVaisseau>> }
type L = Lecture<unknown>;

const seg = (cle: string): string => cle.replace(/~/g, '~0').replace(/\//g, '~1');
const entite = (cle: string): string => `entite:${cle}`;
const cleDe = (espace: string): string => espace.slice(espace.indexOf(':') + 1);

// ---- The commands.

const nomTire = z.string().regex(MOTIF_NOM_TIRE);
const numeroCrise = z.int().min(1).max(10);
const total = z.int().min(-99).max(999);
const id = z.string().min(1).max(200);
/** Which fighter: a ship, or an installation by its key. Neither: the ship `pour` is aboard, else the one whose turn it is. */
const qui = { vaisseau: refParticipant().optional(), installation: z.string().min(1).max(64).optional() };
const fuite = z.int().min(0).max(FUITE_MAX);

const nomPublic = z.string().regex(MOTIF_NOM_TIRE).nullable();
/** What the table reads: who shot whom, whether an action of the players succeeded, a crisis on their ship. Never a figure. */
const partTouche = z.strictObject({ modele: z.literal('swn.espace.touche'), donnees: z.strictObject({ de: nomPublic, sur: nomPublic }) });
const partCrise = z.strictObject({ modele: z.literal('swn.espace.crise'), donnees: z.strictObject({ sur: nomPublic, crise: numeroCrise }) });
const partAction = z.strictObject({ modele: z.literal('swn.espace.action'), donnees: z.strictObject({ v: nomPublic, action: z.string(), reussi: z.boolean() }) });
/** What those aboard the ship that was hit read besides: their own hull. */
const partToucheSoi = z.strictObject({
  modele: z.literal('swn.espace.touche'),
  donnees: z.strictObject({ de: nomPublic, sur: nomPublic, points: z.int().min(0), reste: z.int().min(0), max: z.int().min(1) }),
});
const publicCoup = { table: z.union([partTouche, partCrise]), soi: partToucheSoi };
const publicAction = { table: partAction };

const SORTES_JET = ['agir', 'depasser', 'gerer', 'esquive'].map((n) => `${MODULE_ESPACE}:${n}`);
const SORTES_TIR = ['tirer', 'esquive'].map((n) => `${MODULE_ESPACE}:${n}`);
/** A command that completes a roll or a shot follows the entry that asked for it: undone with it. */
const suitJet = { champ: 'jet', sortes: SORTES_JET };
const suitTir = { champ: 'tir', sortes: SORTES_TIR };

const commandes = {
  // -- Before the fight.
  /** Brings a ship in, or takes one out. In the fight, the one that comes in rolls its initiative. */
  composer: {
    forme: 1,
    schema: z.strictObject({
      ajouter: schemaLigneEngagement.extend({ cle: schemaLigneEngagement.shape.cle.optional() }).optional(),
      retirer: refParticipant().optional(), retirer_installation: z.string().min(1).max(64).optional(),
    }),
  },
  vue: { forme: 1, schema: z.strictObject({ vaisseau: refParticipant(), vue: z.enum(VUES_PARTICIPANT) }) },
  /** The initiative of a fighter: the die said (`de`), or thrown by the app. */
  initiative: { forme: 1, schema: z.strictObject({ ...qui, de: z.int().min(1).max(8).optional() }) },
  /** Settles a tie: `ordre`, the keys of the tied fighters, the first to play first; absent, the app throws until none is left. */
  departager: { forme: 1, schema: z.strictObject({ init: z.int().min(0), ordre: z.array(z.string().min(1).max(64)).min(2).max(36).optional() }) },
  // -- The turns.
  /** Begins: the players' ships with nobody aboard leave, whoever has no initiative rolls it, the first one plays. */
  debuter: { forme: 1, schema: z.strictObject({}) },
  /** Ends the turn of the present fighter. `depuis_pas`: the turn the sender sees, so that two taps never skip one. */
  suivant: { forme: 1, schema: z.strictObject({ depuis_pas: z.int().min(0) }) },
  /** Takes a fighter out of the fight, or brings it back (`revient`). */
  sortir: { forme: 1, schema: z.strictObject({ ...qui, revient: z.literal(true).optional() }) },
  /** The lead of `a` on `b`, as it is to be. */
  fuite_regler: { forme: 1, schema: z.strictObject({ a: refParticipant(), b: refParticipant(), n: fuite }) },
  // -- The actions.
  agir: {
    forme: 1, joueur: true,
    schema: z.strictObject({ vaisseau: refParticipant().optional(), poste: schemaPoste.optional(), action: z.enum(ACTIONS_AGIR), contre: refParticipant().optional() }),
  },
  /** One weapon: a single shot, or an aimed one. Several: all of them, each its target. An installation fires for nothing. */
  tirer: { forme: 1, joueur: true, schema: z.strictObject({ ...qui, armes: z.array(id).min(1).max(16), vise: z.literal(true).optional() }) },
  /** A weapon to dodge, on one ship: its pilot rolls, and the app applies. */
  esquive: { forme: 1, schema: z.strictObject({ ...qui, arme: id, cible: refParticipant() }) },
  devoir: { forme: 1, joueur: true, schema: z.strictObject({ vaisseau: refParticipant().optional() }) },
  depasser: { forme: 1, joueur: true, schema: z.strictObject({ vaisseau: refParticipant().optional(), competence: id.optional(), attribut: z.string().max(8).optional() }) },
  /** Deals with a crisis of the ship. Its difficulty is 10; the GM sets another one with `jet_regler`. */
  gerer: { forme: 1, joueur: true, schema: z.strictObject({ vaisseau: refParticipant().optional(), crise: nomTire, competence: id.optional(), attribut: z.string().max(8).optional() }) },
  soutenir: { forme: 1, joueur: true, schema: z.strictObject({ vaisseau: refParticipant().optional(), poste: schemaPoste.exclude(['capitaine']) }) },
  // -- The rolls. `contre` names an opponent of the roll; absent, the roll is that of the one who acts, or of its only opponent.
  lancer: { forme: 1, suit: suitJet, schema: z.strictObject({ jet: nomTire, contre: refParticipant().optional() }), public: publicCoup },
  total: { forme: 1, joueur: true, suit: suitJet, schema: z.strictObject({ jet: nomTire, total }) },
  total_contre: { forme: 1, suit: suitJet, schema: z.strictObject({ jet: nomTire, contre: refParticipant().optional(), total }) },
  effacer_total: { forme: 1, suit: suitJet, schema: z.strictObject({ jet: nomTire, contre: refParticipant().optional() }) },
  jet_regler: {
    forme: 1, suit: suitJet,
    schema: z.strictObject({
      jet: nomTire, difficulte: z.int().min(2).max(30).optional(), niveau: z.int().min(0).max(5).optional(), bonus: z.int().min(-20).max(30).optional(),
      competence: id.optional(), attribut: z.string().max(8).optional(), contre: refParticipant().optional(),
    }),
  },
  /** For a roll against all: whether it beats this opponent, whatever the totals say. */
  cocher: { forme: 1, suit: suitJet, schema: z.strictObject({ jet: nomTire, contre: refParticipant(), res: z.boolean() }) },
  /** For a roll against all: applies what is ticked. */
  valider: { forme: 1, suit: suitJet, schema: z.strictObject({ jet: nomTire }), public: publicAction },
  /** Concludes a roll and applies its effect. The app sends it by itself when it can tell; « change » is this one with `remplace`. */
  trancher: { forme: 1, suit: suitJet, schema: z.strictObject({ jet: nomTire, res: z.enum(['fait', 'rate']), systeme: id.optional() }), public: publicAction },
  // -- The shots.
  tir_lancer: { forme: 1, suit: suitTir, schema: z.strictObject({ tir: nomTire }) },
  tir_total: { forme: 1, joueur: true, suit: suitTir, schema: z.strictObject({ tir: nomTire, total, flak: total.optional() }) },
  tir_degats: { forme: 1, joueur: true, suit: suitTir, schema: z.strictObject({ tir: nomTire, total: z.int().min(0).max(999), flak: z.int().min(0).max(999).optional() }) },
  tir_degats_lancer: { forme: 1, suit: suitTir, schema: z.strictObject({ tir: nomTire }) },
  /** The system an aimed shot is after. */
  viser: { forme: 1, suit: suitTir, schema: z.strictObject({ tir: nomTire, systeme: id.nullable() }) },
  /** Applies a shot to a target, or says it missed: exactly one of `sur`, `installation`, `rate`. */
  regler: {
    forme: 1, suit: suitTir, public: publicCoup,
    schema: z.strictObject({ tir: nomTire, sur: refParticipant().optional(), installation: z.string().min(1).max(64).optional(), rate: z.literal(true).optional(), systeme: id.optional() }),
  },
  // -- The crises.
  /**
   * A crisis instead of a hit. Sent with `remplace`, the settlement of the shot: the hull and the system are then as if the hit
   * had never been, which is why the target is named again (`sur`). `crise` absent: 1d10. `tenez_bon`: the action of the captain.
   */
  crise_a_la_place: {
    forme: 1, suit: suitTir, public: publicCoup,
    schema: z.strictObject({ tir: nomTire, sur: refParticipant(), systeme: id.optional(), crise: numeroCrise.optional(), tenez_bon: z.literal(true).optional() }),
  },
  /** Another crisis for the same hit: the deadline does not move. */
  echanger: { forme: 1, suit: suitTir, schema: z.strictObject({ tir: nomTire, crise: numeroCrise.optional() }) },
  /** No crisis after all: the ship takes the hit, and may accept one again. */
  sans_crise: { forme: 1, suit: suitTir, public: publicCoup, schema: z.strictObject({ tir: nomTire }) },
  crise: { forme: 1, schema: z.strictObject({ vaisseau: refParticipant(), crise: numeroCrise.optional() }) },
  crise_oter: { forme: 1, public: publicCoup, schema: z.strictObject({ vaisseau: refParticipant(), crise: nomTire }) },
  // -- The hand of the GM.
  regler_tour: { forme: 1, schema: z.strictObject({ ...qui, champ: z.enum(['duree', 'pc', 'initiative']), valeur: z.int().min(0).max(99) }) },
  /** Takes away what weighs on a ship: exactly one of an effect, the support, the overload, what it gained against a ship. */
  effet_oter: { forme: 1, schema: z.strictObject({ vaisseau: refParticipant(), effet: nomTire.optional(), soutien: z.literal(true).optional(), malus: z.literal(true).optional(), contre: refParticipant().optional() }) },
} satisfies Record<string, DefCommande>;
type NomCommande = keyof typeof commandes;

// ---- The work of one command.

class Refuse extends Error { constructor(readonly refus: Raison & { champ?: string }) { super(refus.code); } }
const refuser = (code: string, raison: string, champ?: string): never => { throw new Refuse({ code, raison, ...(champ === undefined ? {} : { champ }) }); };
const exiger = (r: Raison | null, champ?: string): void => { if (r !== null) refuser(r.code, r.raison, champ); };

/** What an entry says besides its deltas. */
type Suite = { dit: Dit } & Partial<Pick<EntreeDecidee, 'annulable' | 'ou' | 'public'>>;

/**
 * The entries of one command, being made. Each delta is applied at once to a copy, so that what follows reads the state as it
 * then is; `clore` files what was laid since the last one as ONE entry. Dice are written in the order they are thrown.
 */
class Travail {
  readonly entrees: EntreeDecidee[] = [];
  readonly m: Combat;
  private readonly docs = new Map<string, unknown>();
  private ecarts: Ecart[] = [];
  private jets: Jet[] = [];
  private mesures: Mesure[] = [];

  constructor(l: L, readonly espace: string, readonly c: Commande, readonly h: Hasard) {
    const lu: L = { ...l, etat: <T,>(s: string) => (this.docs.has(s) ? this.docs.get(s) as T : l.etat<T>(s)) };
    this.m = new Combat(lu, l.etat<EtatEspace>(espace)!);
  }
  get e(): EtatEspace { return this.m.e; }
  get l(): L { return this.m.l; }
  x(cle: string): Combattant { return this.e.vx[cle]!; }

  /** Has a document read as if it were in the session: a ship its own entry is about to bring in. */
  supposer(espace: string, doc: unknown): void { this.docs.set(espace, doc); }
  ecrire(...ecarts: Ecart[]): void {
    for (const e of ecarts) {
      const r = appliquerEcart(e.espace === this.espace ? this.e : this.l.etat(e.espace) ?? null, e);
      if ('impossible' in r) throw new Error(`${this.c.sorte}: ${e.espace} ${e.chemin}: ${r.impossible}`);
      if (e.espace === this.espace) this.m.e = r.doc as EtatEspace; else this.docs.set(e.espace, r.doc);
      this.ecarts.push(e);
    }
  }
  /** Puts a value in the state of the fight; `undefined` takes the key away. */
  val(chemin: string, apres?: unknown): void { this.ecrire({ espace: this.espace, chemin, g: 'valeur', ...(apres === undefined ? {} : { apres }) }); }
  vx(cle: string, champ: string, apres?: unknown): void { this.val(`/vx/${cle}/${champ}`, apres); }
  plus(cle: string, champ: string, delta: number, bornes: [number, number | null] = [0, null]): void {
    if (delta !== 0) this.ecrire({ espace: this.espace, chemin: `/vx/${cle}/${champ}`, g: 'nombre', delta, bornes });
  }
  faire(cle: string, action: string): void { this.ecrire({ espace: this.espace, chemin: `/vx/${cle}/faites`, g: 'ensemble', plus: [action] }); }

  /** Rolls dice and writes them; gives their sum. */
  des(cle: string, n: number, faces: number, bonus: number, plus: Partial<Jet> = {}): number {
    const des = lancer(n, faces, () => this.h.reel());
    const somme = des.reduce((a, b) => a + b, 0);
    const formule = `${n}d${faces}${bonus === 0 ? '' : bonus > 0 ? `+${bonus}` : bonus}`;
    this.jets.push({
      cle, ...(MOTIF_FORMULE.test(formule) ? { formule } : {}), des: des.map((valeur) => ({ faces, valeur, garde: true })), bonus, total: somme + bonus,
      source: this.c.acteur.porte === 'app' ? 'app' : 'serveur', ...plus,
    });
    return somme;
  }
  /** Writes a roll made on the table: its total, or that it is awaited. */
  table(cle: string, valeur: number | null, plus: Partial<Jet> = {}): void { this.jets.push({ cle, des: null, total: valeur, source: 'table', ...plus }); }

  /** One pass of a tie-break: a d8 for each of those still tied, in their order. */
  passe(n: number, lies: number): number[] {
    const des = lancer(lies, 8, () => this.h.reel());
    this.jets.push({ cle: `departage.${n}`, formule: `${lies}d8`, des: des.map((valeur) => ({ faces: 8, valeur, garde: true })), total: null, source: this.c.acteur.porte === 'app' ? 'app' : 'serveur' });
    return des;
  }

  /** Moves the hull of a ship; gives the points really moved. */
  coque(cible: string, delta: number, sujet?: string): number {
    const bouge = coqueBougee(this.m.navire(cible)!, delta);
    this.ecrire(ecartCoque(entite(cible), delta));
    this.mesures.push({
      nom: `swn.vaisseau.coque_${delta < 0 ? 'perdue' : 'rendue'}`, valeur: Math.abs(bouge), ...(sujet === undefined ? {} : { sujet }), cible, ecart: this.ecarts.length - 1,
    });
    return Math.abs(bouge);
  }
  /** One step down for a system that is hit. */
  abimer(cible: string, systeme: string): void { const e = ecartSystemeTouche(entite(cible), this.m.navire(cible)!, systeme); if (e) this.ecrire(e); }
  etatSysteme(cible: string, systeme: string, apres: EtatSysteme): void {
    this.ecrire({ espace: entite(cible), chemin: `/systemes/${seg(systeme)}/etat`, g: 'valeur', avant: this.m.navire(cible)!.systemes[systeme]?.etat, apres });
  }
  moteurs(cible: string, delta: number): void { this.ecrire({ espace: entite(cible), chemin: '/moteurs/rang', g: 'nombre', delta, bornes: BORNES_MOTEURS }); }

  clore(nom: NomCommande, donnees: Record<string, unknown>, { dit, annulable = 'toujours', ou, public: publique }: Suite): void {
    const { ecarts, jets, mesures } = this;
    this.entrees.push({
      sorte: `${MODULE_ESPACE}:${nom}`, forme: commandes[nom].forme, regles: REGLES, donnees, ecarts, annulable, dit,
      ...(jets.length > 0 ? { jets } : {}), ...(mesures.length > 0 ? { mesures } : {}), ...(ou ? { ou } : {}), ...(publique ? { public: publique } : {}),
    });
    [this.ecarts, this.jets, this.mesures] = [[], [], []];
  }
  /** Files the entry of the command itself, with the data it was sent. */
  fin(modele: string, donnees: Record<string, unknown>, suite: Omit<Suite, 'dit'> = {}): void {
    this.clore(this.c.sorte.slice(MODULE_ESPACE.length + 1) as NomCommande, this.c.donnees, { dit: { modele: `swn.espace.${modele}`, donnees }, ...suite });
  }

  // ---- Who is named.

  /** An installation has no name in the thread: the sentence carries it. */
  dit(cle: string, champ = 'v'): Record<string, unknown> { const f = this.e.vx[cle]?.fixe; return { [champ]: cle, ...(f ? { [`nom_${champ}`]: f.nom } : {}) }; }
  /** How the table names a fighter: its public id, its name in this episode when it is a shape, `null` when it is hidden. */
  public(cle: string): string | null { return nomDeTable(this.l, this.e, cleDe(this.espace), cle); }
}

function nomDeTable(l: L, e: EtatEspace, episode: string, cle: string): string | null {
  const x = e.vx[cle];
  if (x === undefined || x.fixe !== null || x.vue === 'cache') return null;
  return x.vue === 'portrait' ? l.participant(cle)?.pid ?? null : l.etat<EtatFil>('fil')?.episodes[episode]?.alias[cle] ?? null;
}

/** The ship someone is aboard, among those of the fight. */
const navireDe = (m: Combat, membre: string): string | undefined =>
  Object.keys(m.e.vx).find((cle) => { const n = m.navire(cle); return n !== null && Object.hasOwn(n.equipage.a_bord, membre); });

/** The fighter a command is about: the one named, else the ship of who acts, else the one whose turn it is. */
function vise(t: Travail, champ = 'vaisseau'): string {
  const d = t.c.donnees as { vaisseau?: string; installation?: string };
  const { pour } = t.c.acteur;
  const cle = d.vaisseau ?? d.installation ?? (pour === undefined ? undefined : navireDe(t.m, pour)) ?? t.e.courant ?? undefined;
  if (cle === undefined || !Object.hasOwn(t.e.vx, cle)) return refuser('pas_dans_ce_combat', 'Ce vaisseau n’est pas dans ce combat.', champ);
  return cle;
}
const present = (t: Travail, cle: string, champ: string): string =>
  (Object.hasOwn(t.e.vx, cle) ? cle : refuser('pas_dans_ce_combat', 'Ce vaisseau n’est pas dans ce combat.', champ));
const enCours = (t: Travail): void => { if (t.e.phase !== 'cours') refuser('pas_commence', 'Le combat n’a pas commencé.'); };

// ---- A fighter comes in.

const TOUR_NEUF = { faites: [], qui: {}, soutien: null, effets: {}, contre: {}, malus: 0, cap_engage: 0 };
const combattantNeuf = (ordreArrivee: number, plus: Partial<Combattant>): Combattant => ({
  ordre: ordreArrivee, vue: 'portrait', init: null, duree: 0, absent_si: null, sorti: null, tour_round: 0, tour_pas: 0, acceptee_round: 0, acceptees: 0, controles: 0,
  crises: {}, fuite: {}, pc: 0, ...structuredClone(TOUR_NEUF), fixe: null, ...plus,
});
/** An installation: its key is its own, never that of a participant. */
export const cleInstallation = (cle: string): string => `installation.${cle}`;
const installation = (i: InstallationEngagement, ordreArrivee: number): Combattant => combattantNeuf(ordreArrivee, {
  vue: 'cache', duree: i.duree ?? 0,
  fixe: {
    nom: i.nom, camp: i.camp, initiative: i.initiative ?? 0,
    armes: i.armes.map(({ bonus = bonusParDefaut(1), perforant = 0, traits = [], ...a }) => ({ id: a.cle, ...a, perforant, traits, bonus })),
  },
});

const cleValide = (cle: string): boolean => cle.length <= CLE_PARTICIPANT_MAX && MOTIF_CLE_PARTICIPANT.test(cle);
/** « Butor » and « Butor » are « Butor » and « Butor 2 »: the first number nobody bears. */
function nomLibre(nom: string, pris: ReadonlySet<string>): string {
  if (!pris.has(nom)) return nom;
  const base = nom.replace(/ \d+$/, '');
  let n = 2;
  while (pris.has(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
}

/** Those already in the fight, while its ships are being gathered. */
interface Assemblee { base: string; cles: Set<string>; noms: Set<string>; membres: Set<string>; ordre: number }
type Engage = { cle: string; x: Combattant; ne?: ParticipantNe; ecarts: Ecart[] };

/** The ships of the session, and who is aboard each. */
const navires = (l: L): { cle: string; etat: EtatVaisseau }[] =>
  l.espaces('entite:').map(cleDe).filter((cle) => l.participant(cle)?.genre === MODULE_VAISSEAU).map((cle) => ({ cle, etat: l.etat<EtatVaisseau>(entite(cle))! }));

/**
 * Makes a fighter of a line. A ship the session already holds is ONE hull: it is taken as it is. One with a lore sheet enters the
 * session for good. The others live as long as the fight. A member who is not in the session, or who is aboard another
 * ship, is left where they are.
 */
function engager(l: L, ligne: LigneEngagement, a: Assemblee): Engage | { manque: EtatEspace['manques'][string] } {
  const { source, camp, vue, duree = 0, absent_si = null, nom, portrait, cle: cleLigne, equipiers, ...couche } = ligne;
  const dansUn = new Map(navires(l).flatMap(({ cle, etat }) => Object.keys(etat.equipage.a_bord).map((m) => [m, cle] as const)));
  const assis = (cle: string) => (equipiers ?? []).filter((e) => l.participant(e.participant) !== undefined && !a.membres.has(e.participant) && (dansUn.get(e.participant) ?? cle) === cle);
  const x = combattantNeuf(a.ordre, { vue, duree, absent_si });
  const inscrire = (cle: string, membres: readonly { participant: string }[], leNom: string): void => {
    a.cles.add(cle); a.noms.add(leNom); a.ordre += 1;
    for (const m of membres) a.membres.add(m.participant);
  };
  const ajustements = (cle: string): AjustementsCombat => { const l2 = assis(cle); return { ...couche, ...(l2.length > 0 ? { equipiers: l2 } : {}) }; };

  const dejaLa = (cle: string): Engage | { manque: 'deja_engage' } => {
    if (a.cles.has(cle)) return { manque: 'deja_engage' };
    const etat = l.etat<EtatVaisseau>(entite(cle))!;
    const reglages = ajustements(cle);
    const reste = Object.entries(etat.ajustements).some(([k, v]) => (k === 'bonus' ? Object.keys(v as object).length > 0 : v !== undefined));
    const joueurABord = [...Object.keys(etat.equipage.a_bord), ...assis(cle).map((e) => e.participant)].some((m) => l.participant(m)?.genre === CLE_PJ);
    inscrire(cle, assis(cle), etat.nom);
    return {
      cle, x,
      ecarts: [
        // What an earlier encounter adjusted does not follow the ship into this one.
        ...(Object.keys(reglages).length > 0 || reste ? ecartsAjustements(entite(cle), reglages) : []),
        ...(camp !== etat.camp && !joueurABord ? [{ espace: entite(cle), chemin: '/camp', g: 'valeur' as const, avant: etat.camp, apres: camp }] : []),
      ],
    };
  };
  if ('participant' in source) return l.participant(source.participant)?.genre === MODULE_VAISSEAU ? dejaLa(source.participant) : { manque: 'participant_absent' };

  let amorce: AmorceVaisseau;
  if ('combat' in source) {
    const lue = (l.systeme as ContexteEspace | undefined)?.vaisseaux;
    if (!lue || !Object.hasOwn(lue, source.combat)) return { manque: 'combat_introuvable' };
    amorce = lue[source.combat]!;
  } else {
    const { combat } = resoudreFicheCombat(source.libre);
    if (combat === null) return { manque: 'coque_illisible' };
    amorce = { nom: nom ?? 'Vaisseau', combat, source: null };
  }
  // The ship this sheet makes when it is EXPECTED in the session: the same hull, with or without a lore sheet. Without one, it only
  // enters for the length of the fight, and a second line of the same sheet is another hull.
  const attendu = 'combat' in source ? `vaisseau.${source.combat}` : null;
  const nomme = amorce.source?.fiche != null ? attendu : null;
  const la = attendu === null ? undefined : l.participant(attendu);
  const parti = nomme === null && attendu !== null && l.etat<EtatFil>('fil')?.participants[attendu]?.retire === true;
  if (attendu !== null && la?.genre === MODULE_VAISSEAU && la.portee === 'seance' && !parti && !a.cles.has(attendu)) return dejaLa(attendu);
  const seance = nomme !== null && cleValide(nomme) && !a.cles.has(nomme);
  const propre = [`${a.base}.${cleLigne}`, ...Array.from({ length: 99 }, (_, i) => `${a.base}.${i + 2}.${cleLigne}`), `vaisseau.${cleLigne}`]
    .find((cle) => cleValide(cle) && !a.cles.has(cle) && l.participant(cle) === undefined);
  const cle = seance ? nomme : propre!;
  const leNom = nomLibre(nom ?? amorce.nom, a.noms);
  const ne: ParticipantNe = {
    cle, module: MODULE_VAISSEAU, genre: MODULE_VAISSEAU, nom: leNom, portee: seance ? 'seance' : 'episode',
    source: seance ? { outil: amorce.source!.outil, cle: amorce.source!.cle, id: null } : null,
    amorce: {
      ...amorce, nom: leNom, camp, combat: portrait === undefined ? amorce.combat : { ...amorce.combat, portrait }, ajustements: ajustements(cle),
      // A second hull of the same sheet is not the ship of the lore: nothing of it goes back there.
      ...(seance || amorce.source === null ? {} : { source: { ...amorce.source, fiche: null, id: null }, etat: null }),
    } satisfies AmorceVaisseau,
  };
  inscrire(cle, assis(cle), leNom);
  return { cle, x, ne, ecarts: [] };
}

const personnages = (l: L): Record<string, true> =>
  Object.fromEntries(l.espaces('entite:').map(cleDe).filter((cle) => l.participant(cle)?.genre === CLE_PJ).map((cle) => [cle, true as const]));
/** Every pair of fighters starts with no lead: a delta that adds needs a number to add to. */
const sansAvance = (vx: Record<string, Combattant>): Record<string, Combattant> => {
  const mobiles = Object.keys(vx).filter((k) => vx[k]!.fixe === null);
  return Object.fromEntries(Object.entries(vx).map(([k, x]) => [k, x.fixe ? x : { ...x, fuite: Object.fromEntries(mobiles.filter((b) => b !== k).map((b) => [b, 0])) }]));
};
const etatVide = (joueurs: Record<string, true>): EtatEspace => ({ phase: 'preparation', round: 0, pas: 0, courant: null, vx: {}, egal: {}, jets: {}, tirs: {}, joueurs, manques: {} });

/** A fight is born, in preparation: nobody has rolled. A line no ship can be made of is said in `manques`, and the rest is played. */
function naitre(l: L, element: ElementLu | null): Naissance<EtatEspace> {
  const etat = etatVide(personnages(l));
  if (element === null) return { etat, titre: null, participants: [], deja: [] };
  const d = schemaElementEngagement.parse(element.donnees);
  const a: Assemblee = { base: element.cle, cles: new Set(), noms: new Set(), membres: new Set(), ordre: 0 };
  const participants: ParticipantNe[] = [];
  const deja: string[] = [];
  const ecarts: Ecart[] = [];
  for (const ligne of d.lignes) {
    const r = engager(l, ligne, a);
    if ('manque' in r) { etat.manques[ligne.cle] = r.manque; continue; }
    etat.vx[r.cle] = r.x;
    if (r.ne) participants.push(r.ne); else deja.push(r.cle);
    ecarts.push(...r.ecarts);
  }
  for (const i of d.installations) { etat.vx[cleInstallation(i.cle)] = installation(i, a.ordre); a.ordre += 1; }
  etat.vx = sansAvance(etat.vx);
  return { etat, titre: d.titre, participants, deja, ...(ecarts.length > 0 ? { ecarts } : {}) };
}

// ---- The public parts.

/** A hit: the table reads who and whom, those aboard the ship that takes it read their hull. Nothing when neither can be named. */
function partsCoup(t: Travail, de: string | null, sur: string, perdu: number): EntreeDecidee['public'] {
  const donnees = { de: de === null ? null : t.public(de), sur: t.public(sur) };
  const n = t.m.navire(sur);
  if (perdu === 0 || n === null || (donnees.de === null && donnees.sur === null)) return undefined;
  const modele = 'swn.espace.touche';
  const soi: PartLue = { modele, donnees: { ...donnees, points: perdu, reste: n.coque.pv, max: n.derive.pv_max } };
  const aBord = aNous(t.m, sur) ? Object.keys(n.equipage.a_bord).filter((cle) => t.l.participant(cle) !== undefined) : [];
  return { table: { modele, donnees }, ...(aBord.length === 0 ? {} : { soi: Object.fromEntries(aBord.map((cle) => [cle, soi])) }) };
}
/** The outcome of an action: the players' only. What an opponent tries is never told. */
const partsAction = (t: Travail, v: string, action: ActionJet, reussi: boolean): EntreeDecidee['public'] =>
  (aNous(t.m, v) ? { table: { modele: 'swn.espace.action', donnees: { v: t.public(v), action, reussi } } } : undefined);

// ---- Rolls: made, completed, concluded.

type Cote = { bonus: number; par: string | null; de: number | null; dit: number | null };
/** One side of a roll. The app throws for a crew set as a whole; a crew of members throws its own dice. */
function lancerCote(t: Travail, cle: string, v: string, { bonus, par }: { bonus: number; par: string | null }, seuil: number | null): Cote {
  const plus: Partial<Jet> = { sujet: par ?? v, ...(seuil === null ? {} : { seuil }) };
  if (!meneParJoueurs(t.m, v)) return { bonus, par, de: t.des(cle, 2, 6, bonus, plus), dit: null };
  if (cle === 'action') t.table(cle, null, plus);
  return { bonus, par, de: null, dit: null };
}
const enFace = (t: Travail, v: string, action: ActionJet): Cote & { cle: string } => ({ cle: v, ...lancerCote(t, `contre.${v}`, v, valeurDAction(t.m, v, action), null) });

function poserJet(t: Travail, j: Pick<JetEspace, 'action' | 'v'> & Partial<JetEspace>, valeur: { bonus: number; niveau: number; par: string | null }): string {
  const nom = t.h.cle();
  const seuil = j.difficulte ?? null;
  t.val(`/jets/${nom}`, {
    pas: t.e.pas, competence: null, attribut: null, crise: null, tir: null, contre: null, vs: null, res: null, ...j, difficulte: seuil, niveau: valeur.niveau,
    ...lancerCote(t, 'action', j.v, valeur, seuil),
  } satisfies JetEspace);
  return nom;
}
function jetDe(t: Travail, attend = true): { nom: string; j: JetEspace } {
  const nom = t.c.donnees.jet as string;
  const j = Object.hasOwn(t.e.jets, nom) ? t.e.jets[nom] : undefined;
  if (j === undefined || !Object.hasOwn(t.e.vx, j.v)) return refuser('jet_inconnu', 'Ce jet n’est pas dans ce combat.', 'jet');
  if (attend && j.res !== null) refuser('jet_regle', 'Ce jet est déjà conclu : changez sa conclusion.', 'jet');
  return { nom, j };
}
/** The path of one side of a roll: who acts, or the opponent named. */
function coteDe(t: Travail, nom: string, j: JetEspace, contre: string | undefined): { chemin: string; c: Cote; qui: string } {
  if (contre === undefined) return { chemin: `/jets/${nom}`, c: j, qui: j.v };
  if (j.contre?.cle === contre) return { chemin: `/jets/${nom}/contre`, c: j.contre, qui: contre };
  const c = j.vs !== null && Object.hasOwn(j.vs, contre) ? j.vs[contre] : undefined;
  return c === undefined ? refuser('pas_adversaire', 'Ce vaisseau n’est pas en face de ce jet.', 'contre') : { chemin: `/jets/${nom}/vs/${contre}`, c, qui: contre };
}
/** Ticks again whom a roll against all beats. */
function cocherTous(t: Travail, nom: string): void {
  const j = t.e.jets[nom]!;
  if (j.vs === null) return;
  for (const [k, ok] of Object.entries(batTous(j))) if (j.vs[k]!.ok !== ok) t.val(`/jets/${nom}/vs/${k}/ok`, ok);
}
/** The turn a roll was made in is still that of its ship: what it gives to the turn is given. */
const memeTour = (t: Travail, j: JetEspace): boolean => t.x(j.v).tour_pas <= j.pas;

/** Concludes a roll by itself when it can, in an entry of its own. */
function avancer(t: Travail, nom: string): void {
  const j = t.e.jets[nom]!;
  const r = conclure(t.m, j);
  if (j.res !== null || !('res' in r)) return;
  if (j.vs !== null) { valider(t, nom); return; }
  if (j.action === 'esquive') {
    const tir = t.e.tirs[j.tir!];
    if (tir === undefined || tir.regle !== null || tir.cible === null || (r.res === 'rate' && tir.degats === null)) return;
    reglerTir(t, j.tir!, r.res === 'fait' ? null : tir.cible, undefined);
    return;
  }
  trancher(t, nom, r.res, r.systeme);
}

/** Lays the outcome of a roll and its effect, and files the entry. */
function trancher(t: Travail, nom: string, res: 'fait' | 'rate', systeme?: string): void {
  const j = t.e.jets[nom]!;
  const { v, niveau: n } = j;
  const dit: Record<string, unknown> = { v, action: j.action, par: j.par, total: totalDe(j), n };
  const ici = memeTour(t, j);
  t.val(`/jets/${nom}/res`, res);
  if (res === 'rate') {
    if (j.action === 'depasser' && ici) t.plus(v, 'pc', -1);
  } else {
    const navire = t.m.navire(v)!;
    switch (j.action) {
      case 'evasives': case 'fantome': if (ici) t.vx(v, `effets/${nom}`, { genre: j.action, ca: n }); break;
      case 'booster': if (ici) t.vx(v, `effets/${nom}`, { genre: j.action, vitesse: 2 }); break;
      case 'controle': dit.points = t.coque(v, n * reparationParNiveau(navire), j.par ?? v); break;
      case 'reparations': {
        const l = reparables(navire);
        if (l.length > 0 && (systeme === undefined || !l.includes(systeme))) refuser('systeme_requis', 'Il faut dire quel système réparer.', 'systeme');
        if (systeme !== undefined && l.length > 0) {
          if (systeme === ID_MOTEURS) t.moteurs(v, 1); else t.etatSysteme(v, systeme, 'sain');
          dit.systeme = nomSysteme(navire, systeme);
        }
        break;
      }
      case 'surcharge': case 'contremesures': {
        if (j.contre === null) return refuser('cible_requise', 'Il faut dire contre qui.', 'contre');
        const { cle: contre } = j.contre;
        if (Object.hasOwn(t.e.vx, contre)) { if (j.action === 'surcharge') t.plus(contre, 'malus', n); else if (ici) t.vx(v, `contre/${contre}`, 2 * n); }
        dit.contre = contre;
        break;
      }
      case 'depasser': if (ici) t.plus(v, 'pc', n + 1); break;
      case 'crise': {
        const k = j.crise === null ? undefined : t.x(v).crises[j.crise];
        if (k) { t.vx(v, `crises/${j.crise}`); dit.crise = k.k; }
        break;
      }
      default: break;
    }
  }
  t.clore('trancher', { jet: nom, res, ...(systeme === undefined ? {} : { systeme }) }, {
    dit: { modele: `swn.espace.action_${res === 'fait' ? 'reussie' : 'ratee'}`, donnees: dit }, public: partsAction(t, v, j.action, res === 'fait'),
  });
}

/** Whoever has shaken off every opponent in play leaves, in an entry of its own. */
function semer(t: Travail, cle: string): void {
  if (t.x(cle).sorti !== null || !aSeme(t.m, cle)) return;
  t.vx(cle, 'sorti', 'fuite');
  t.clore('sortir', { vaisseau: cle }, { dit: { modele: 'swn.espace.sorti', donnees: { ...t.dit(cle), motif: 'fuite' } } });
}
/** Counts a roll against all: a point of lead gained, or taken back, on each one beaten. */
function valider(t: Travail, nom: string): void {
  const j = t.e.jets[nom]!;
  const fuir = j.action === 'fuir';
  const battus = Object.entries(j.vs!).filter(([k, c]) => c.ok && Object.hasOwn(t.e.vx, k)).map(([k]) => k);
  t.val(`/jets/${nom}/res`, 'fait');
  for (const k of battus) { if (fuir) t.plus(j.v, `fuite/${k}`, 1, [0, FUITE_MAX]); else t.plus(k, `fuite/${j.v}`, -1, [0, FUITE_MAX]); }
  t.clore('valider', { jet: nom }, {
    dit: { modele: 'swn.espace.fuite', donnees: { v: j.v, action: j.action, par: j.par, battus } }, public: partsAction(t, j.v, j.action, battus.length > 0),
  });
  if (fuir) semer(t, j.v);
}

// ---- Shots.

function tirDe(t: Travail, attend = true): { nom: string; tir: TirEspace } {
  const nom = t.c.donnees.tir as string;
  const tir = Object.hasOwn(t.e.tirs, nom) ? t.e.tirs[nom] : undefined;
  if (tir === undefined) return refuser('tir_inconnu', 'Ce tir n’est pas dans ce combat.', 'tir');
  if (attend && tir.regle !== null) refuser('tir_regle', 'Ce tir est déjà réglé : changez son règlement.', 'tir');
  return { nom, tir };
}
const lancerToucher = (t: Travail, x: TirEspace, nom: string): void => {
  const plus: Partial<Jet> = { sujet: x.par ?? x.v };
  const naturel = t.des('toucher', 1, 20, x.bonus, plus);
  t.val(`/tirs/${nom}/naturel`, naturel);
  t.val(`/tirs/${nom}/toucher`, naturel + x.bonus);
  if (x.flak) t.val(`/tirs/${nom}/flak/toucher`, t.des('toucher.flak', 1, 20, x.bonus, plus) + x.bonus);
};
/** Rolls the damage of a weapon; a formula that does not read rolls nothing: the GM says the total. */
const lancerDegats = (t: Travail, x: TirEspace, nom: string): boolean => {
  const f = analyserDes(x.arme.degats);
  if (f === null) return false;
  const bonus = f.bonus + x.bonus_degats;
  const un = (cle: string): number => Math.max(0, t.des(cle, f.n, f.faces, bonus, { sujet: x.par ?? x.v }) + bonus);
  t.val(`/tirs/${nom}/degats`, un('degats'));
  if (x.flak) t.val(`/tirs/${nom}/flak/degats`, un('degats.flak'));
  return true;
};
function poserTir(t: Travail, v: string, par: string | null, idArme: string, plus: { vise?: boolean; cible?: string; jet?: string } = {}): string {
  const arme = armesDe(t.m, v).find((a) => a.id === idArme)!;
  const { etat: _e, gardee: _g, posee: _p, changee: _c, bonus: _b, esquive: _d, ...resolue } = arme;
  const b = bonusDeTir(t.m, v, arme, par);
  const nom = t.h.cle();
  const { vise: a_vise = false, cible = null, jet = null } = plus;
  t.val(`/tirs/${nom}`, {
    v, par, pas: t.e.pas, arme: resolue, vise: a_vise, systeme: null, bonus: b.toucher + (a_vise ? MALUS_VISE : 0), bonus_degats: b.degats,
    toucher: null, naturel: null, degats: null, flak: arme.traits.includes('flak') ? { toucher: null, degats: null } : null, cible, jet, regle: null,
  } satisfies TirEspace);
  return nom;
}
/** The weapons named, each kept and in order; a weapon to dodge has its own command. */
function armesNommees(t: Travail, v: string, ids: readonly string[], esquive: boolean, champ: string): void {
  if (new Set(ids).size !== ids.length) refuser('arme_en_double', 'Une arme ne tire qu’une fois.', champ);
  for (const x of ids) {
    const a = armesDe(t.m, v).find((y) => y.id === x);
    if (a === undefined) return refuser('arme_inconnue', 'Ce vaisseau n’a pas cette arme.', champ);
    if (a.etat !== 'sain') refuser('arme_hors_service', `${a.nom} : hors service.`, champ);
    if ((a.esquive !== undefined) !== esquive) refuser(esquive ? 'arme_ordinaire' : 'arme_a_esquiver', esquive ? 'Cette arme se tire avec un jet pour toucher.' : 'Cette arme s’esquive : dites sur qui elle tire.', champ);
  }
}

interface Coup { perdu: number; systeme: string | null }
/** What a shot does to a target, before it is laid: the points it takes, and the system it hits. */
function coupSur(t: Travail, tir: TirEspace, sur: string, systeme: string | undefined): Coup {
  const pris = prendrait(t.m, tir, sur);
  if (pris === null) return refuser('degats_requis', 'Il manque les dégâts de ce tir.', 'tir');
  const l = tir.vise && pris > 0 ? visables(t.m, sur) : [];
  const vise_ = systeme ?? tir.systeme ?? undefined;
  if (l.length > 0 && (vise_ === undefined || !l.includes(vise_))) refuser('systeme_requis', 'Tir visé : il faut dire quel système est touché.', 'systeme');
  return { perdu: pris, systeme: l.length > 0 ? vise_! : null };
}
/** The pilot's roll of a weapon to dodge says what was settled. */
const reglerEsquive = (t: Travail, tir: TirEspace, evite: boolean): void => {
  if (tir.jet !== null && Object.hasOwn(t.e.jets, tir.jet)) t.val(`/jets/${tir.jet}/res`, evite ? 'fait' : 'rate');
};
/** Applies a shot to a target, or files it as missed (`null`). */
function reglerTir(t: Travail, nom: string, sur: string | null, systeme: string | undefined): void {
  const tir = t.e.tirs[nom]!;
  reglerEsquive(t, tir, sur === null);
  const base = { arme: tir.arme.nom, par: tir.par, ...t.dit(tir.v, 'de') };
  if (sur === null) {
    t.val(`/tirs/${nom}/regle`, { sur: null, perdu: 0, systeme: null, crise: null, evite: null });
    t.clore('regler', { tir: nom, rate: true }, { dit: { modele: tir.jet === null ? 'swn.espace.rate' : 'swn.espace.esquive', donnees: { ...base, sur: tir.cible } } });
    return;
  }
  const fixe = estInstallation(t.m, sur);
  const coup = coupSur(t, tir, sur, systeme);
  const perdu = fixe || coup.perdu === 0 ? 0 : t.coque(sur, -coup.perdu, tir.par ?? tir.v);
  if (coup.systeme !== null) t.abimer(sur, coup.systeme);
  t.val(`/tirs/${nom}/regle`, { sur, perdu, systeme: coup.systeme, crise: null, evite: null });
  t.clore('regler', { tir: nom, ...(fixe ? { installation: sur } : { sur }), ...(coup.systeme === null ? {} : { systeme: coup.systeme }) }, {
    dit: { modele: 'swn.espace.touche', donnees: { ...base, ...t.dit(sur, 'sur'), brut: brutContre(t.m, tir, sur), ...ditCoup(t, sur, perdu, coup.systeme) } },
    public: partsCoup(t, tir.v, sur, perdu),
  });
}
const ditCoup = (t: Travail, sur: string, perdu: number, systeme: string | null): Record<string, unknown> => {
  const n = t.m.navire(sur);
  return n === null ? { perdu } : { perdu, reste: n.coque.pv, max: n.derive.pv_max, classe: n.combat.classe, ...(systeme === null ? {} : { systeme: nomSysteme(n, systeme) }) };
};

// ---- Crises.

/** Lays a crisis on a ship: the one said, or 1d10. The eighth hits a system at random, one die among those left. */
function poserCrise(t: Travail, cible: string, dite: number | undefined, plus: { tir?: string; tenez_bon?: boolean; round?: number } = {}): { nom: string; k: number; systeme: string | null } {
  const k = dite ?? t.des('crise', 1, 10, 0);
  const nom = t.h.cle();
  let systeme: { id: string; avant: EtatSysteme | null } | null = null;
  if (k === CRISE_SYSTEME) {
    const l = visables(t.m, cible);
    const touche = l.length > 1 ? l[t.des('systeme', 1, l.length, 0) - 1]! : l[0];
    if (touche !== undefined) {
      systeme = { id: touche, avant: touche === ID_MOTEURS ? null : t.m.navire(cible)!.systemes[touche]!.etat };
      t.abimer(cible, touche);
    }
  }
  t.vx(cible, `crises/${nom}`, { k, round: plus.round ?? t.e.round, pas: t.e.pas, tir: plus.tir ?? null, tenez_bon: plus.tenez_bon ?? false, systeme });
  return { nom, k, systeme: systeme === null ? null : nomSysteme(t.m.navire(cible)!, systeme.id) };
}
/** Takes a crisis off a ship; `rendre`: the system it hit works again as before. */
function oterCrise(t: Travail, cible: string, nom: string, rendre: boolean): void {
  const c = t.x(cible).crises[nom];
  if (c === undefined) return;
  if (rendre && c.systeme !== null) {
    if (c.systeme.id === ID_MOTEURS) t.moteurs(cible, 1);
    else if (Object.hasOwn(t.m.navire(cible)!.systemes, c.systeme.id)) t.etatSysteme(cible, c.systeme.id, c.systeme.avant ?? 'sain');
  }
  t.vx(cible, `crises/${nom}`);
}
/** The shot whose hit became a crisis, and that crisis. */
function criseDuTir(t: Travail): { nom: string; tir: TirEspace; sur: string; crise: string } {
  const { nom, tir } = tirDe(t, false);
  const r = tir.regle;
  if (r === null || r.crise === null || r.sur === null || !Object.hasOwn(t.e.vx, r.sur)) return refuser('sans_crise', 'Aucune crise n’a pris la place de ce coup.', 'tir');
  return { nom, tir, sur: r.sur, crise: r.crise };
}
const partsCrise = (t: Travail, sur: string, k: number): EntreeDecidee['public'] =>
  (aNous(t.m, sur) ? { table: { modele: 'swn.espace.crise', donnees: { sur: t.public(sur), crise: k } } } : undefined);

// ---- Turns.

/** Lays every field of a turn BY VALUE. The captain who said « Tenez bon ! » before it, in this very round, has acted. */
function debutTour(t: Travail, cle: string, round: number, pas: number): void {
  const x = t.x(cle);
  const cap = x.cap_engage === round ? auPoste(t.m, cle, 'capitaine') : null;
  const tour = { ...TOUR_NEUF, pc: pcDepart(t.m, cle), tour_round: round, tour_pas: pas, ...(x.cap_engage === round ? { faites: ['tenezbon'], qui: cap === null ? {} : { [cap]: 'capitaine' } } : {}) };
  for (const [champ, v] of Object.entries(tour)) t.vx(cle, champ, v);
  t.val('/courant', cle);
}
/** The player characters who came since: the core lets those, and only those, send a command here. */
function majJoueurs(t: Travail): void {
  const p = personnages(t.l);
  if (Object.keys(p).some((k) => !Object.hasOwn(t.e.joueurs, k))) t.val('/joueurs', p);
}
function lancerInitiative(t: Travail, cle: string): number {
  const b = bonusInitiative(t.m, cle);
  const init = initiative(t.des(`initiative.${cle}`, 1, 8, b, { sujet: auPoste(t.m, cle, 'passerelle') ?? cle }), b);
  t.vx(cle, 'init', init);
  return init;
}

/** Pays for an action: its points, that it is done, who did it; the support is spent on the first one that costs. */
function payer(t: Travail, v: string, action: Action, par: string | null): number {
  const x = t.x(v);
  if (x.fixe) return 0;
  const { poste, cout: plein } = ACTIONS[action];
  const prix = cout(x, action);
  t.plus(v, 'pc', -prix);
  t.faire(v, action);
  if (par !== null) t.vx(v, `qui/${par}`, poste);
  if (x.soutien === poste && plein > 0) t.vx(v, 'soutien', null);
  return prix;
}
/** Who acts at a post: the member named if they hold it, else its holder. */
function acteurAuPoste(t: Travail, v: string, poste: Poste): string | null {
  const titulaire = auPoste(t.m, v, poste);
  const { pour } = t.c.acteur;
  if (pour !== undefined && meneParJoueurs(t.m, v) && pour !== titulaire) refuser('pas_a_ce_poste', 'Ce membre d’équipage ne tient pas ce poste.', 'poste');
  return titulaire;
}
/** Who does a general action: one of those aboard, and it takes their whole turn. */
function acteurGeneral(t: Travail, v: string): string {
  const { pour } = t.c.acteur;
  const n = t.m.navire(v);
  if (n === null || !meneParJoueurs(t.m, v)) return refuser('equipage_entier', 'L’équipage de ce vaisseau se règle dans son ensemble : ses PC se corrigent à la main.');
  if (pour === undefined || !Object.hasOwn(n.equipage.a_bord, pour)) return refuser('membre_requis', 'Il faut dire quel membre d’équipage agit.', 'pour');
  exiger(refusMembre(t.x(v), pour, 'general'));
  return pour;
}
const enVol = (t: Travail, v: string): void => { enCours(t); if (horsJeu(t.m, v)) refuser('hors_jeu', 'Il n’est plus en jeu.', 'vaisseau'); };

const gestes: Record<NomCommande, (t: Travail, d: never) => Commande[] | void> = {
  composer: (t, d: { ajouter?: Omit<LigneEngagement, 'cle'> & { cle?: string }; retirer?: string; retirer_installation?: string }) => {
    const retire = d.retirer ?? d.retirer_installation;
    if ((d.ajouter === undefined) === (retire === undefined) || (d.retirer !== undefined && d.retirer_installation !== undefined)) return refuser('rien_a_faire', 'Il faut dire qui entre, ou qui sort.');
    if (d.ajouter === undefined) {
      const cle = present(t, retire!, 'retirer');
      if (t.e.phase === 'cours' && t.e.courant === cle) refuser('vaisseau_courant', 'C’est son tour : passez au suivant d’abord.', 'retirer');
      const dit = t.dit(cle);
      t.val(`/vx/${cle}`);
      return void t.fin('retire', dit, { annulable: 'dernier' });
    }
    const cleLigne = d.ajouter.cle ?? `v-${t.h.cle()}`;
    const ligne: LigneEngagement = { ...d.ajouter, cle: cleLigne };
    const faute = verifierLigneEngagement(ligne, 'ajouter');
    if (faute !== null) refuser('ligne_invalide', faute, 'ajouter');
    const vx = Object.keys(t.e.vx);
    const bord = vx.flatMap((k) => Object.keys(t.m.navire(k)?.equipage.a_bord ?? {}));
    const a: Assemblee = {
      base: cleDe(t.espace), cles: new Set(vx), noms: new Set(vx.flatMap((k) => t.m.navire(k)?.nom ?? [])), membres: new Set(bord),
      ordre: Math.max(-1, ...vx.map((k) => t.x(k).ordre)) + 1,
    };
    const r = engager(t.l, ligne, a);
    if ('manque' in r) {
      return r.manque === 'deja_engage' ? refuser('deja_engage', 'Ce vaisseau est déjà dans ce combat.', 'ajouter')
        : refuser(r.manque, 'Ce vaisseau n’a pas de fiche de combat utilisable ici.', 'ajouter.source');
    }
    const { cle, x, ne } = r;
    if (ne) t.supposer(entite(cle), vaisseau.vide(ne.amorce, undefined));
    const autres = vx.filter((k) => !estInstallation(t.m, k));
    t.val(`/vx/${cle}`, { ...x, fuite: Object.fromEntries(autres.map((k) => [k, 0])) });
    for (const k of autres) t.vx(k, `fuite/${cle}`, 0);
    t.ecrire(...r.ecarts);
    majJoueurs(t);
    const init = t.e.phase === 'cours' ? lancerInitiative(t, cle) : null;
    t.fin('entre', { v: cle, nom_v: ne?.nom ?? t.m.navire(cle)!.nom, init }, { annulable: 'dernier' });
    if (!ne) return;
    const { module: _module, ...donnees } = ne;
    return [{
      sorte: `${MODULE_SOCLE}:participant_ajouter`, forme: 1, acteur: t.c.acteur, ou: t.c.ou,
      donnees: { ...donnees, ...(ne.portee === 'episode' ? { episode: cleDe(t.espace) } : {}) },
    }];
  },
  vue: (t, d: { vaisseau: string; vue: VueParticipant }) => {
    t.vx(present(t, d.vaisseau, 'vaisseau'), 'vue', d.vue);
    t.fin('vue', { v: d.vaisseau, vue: d.vue });
  },
  initiative: (t, d: { de?: number }) => {
    const v = vise(t);
    if (d.de === undefined) { const init = lancerInitiative(t, v); return void t.fin('initiative', { ...t.dit(v), init }, { annulable: 'dernier' }); }
    const b = bonusInitiative(t.m, v);
    const init = initiative(d.de, b);
    t.table(`initiative.${v}`, d.de + b, { bonus: b, sujet: auPoste(t.m, v, 'passerelle') ?? v });
    t.vx(v, 'init', init);
    t.fin('initiative', { ...t.dit(v), init }, { annulable: 'dernier' });
  },
  departager: (t, d: { init: number; ordre?: string[] }) => {
    const lies = ordre(t.m).filter((k) => t.x(k).init === d.init);
    if (lies.length < 2) refuser('pas_d_egalite', 'Personne n’est à égalité sur cette initiative.', 'init');
    if (d.ordre !== undefined && ([...d.ordre].sort().join() !== [...lies].sort().join())) refuser('ordre_incomplet', 'Il faut ranger tous ceux qui sont à égalité, et eux seuls.', 'ordre');
    const rangs = d.ordre ?? relancer(t, lies);
    rangs.forEach((k, rang) => t.val(`/egal/${k}`, { init: d.init, rang }));
    t.fin('departage', { ordre: rangs }, { annulable: 'dernier' });
  },
  debuter: (t) => {
    if (t.e.phase !== 'preparation') refuser('deja_commence', 'Le combat a déjà commencé.');
    for (const k of Object.keys(t.e.vx)) if (meneParJoueurs(t.m, k) && Object.keys(t.m.navire(k)!.equipage.a_bord).length === 0) t.val(`/vx/${k}`);
    if (enJeu(t.m).length === 0) refuser('personne_en_jeu', 'Il n’y a aucun vaisseau en état de se battre.');
    majJoueurs(t);
    for (const k of Object.keys(t.e.vx)) if (t.x(k).init === null) lancerInitiative(t, k);
    const premier = enJeu(t.m)[0]!;
    t.val('/phase', 'cours'); t.val('/round', 1); t.val('/pas', 1);
    debutTour(t, premier, 1, 1);
    t.fin('debut', { ...t.dit(premier), ordre: enJeu(t.m).map((k) => ({ v: k, init: t.x(k).init })) }, { annulable: 'dernier', ou: { repere: 'debut' } });
  },
  suivant: (t, d: { depuis_pas: number }) => {
    enCours(t);
    if (d.depuis_pas !== t.e.pas) refuser('tour_perime', 'Le tour a déjà changé.', 'depuis_pas');
    const cur = t.e.courant;
    const duree = cur !== null && Object.hasOwn(t.e.vx, cur) && !horsJeu(t.m, cur) ? t.x(cur).duree : 0;
    if (duree === 1) {
      t.vx(cur!, 'sorti', 'duree');
      t.clore('sortir', estInstallation(t.m, cur!) ? { installation: cur } : { vaisseau: cur }, { dit: { modele: 'swn.espace.sorti', donnees: { ...t.dit(cur!), motif: 'duree' } } });
    }
    let p = prochain(t.m);
    const round = t.e.round + (p?.tour ? 1 : 0);
    if (p?.tour) { nouveauRound(t, round); p = prochain(t.m); }
    if (p === null) return refuser('personne_en_jeu', 'Plus personne n’est en jeu.');
    // The mother is made last, since a breach may put the next one out, and filed first: it throws no die.
    const filles = t.entrees.splice(0);
    if (duree > 0) t.plus(cur!, 'duree', -1);
    if (round !== t.e.round) t.val('/round', round);
    t.val('/pas', t.e.pas + 1);
    majJoueurs(t);
    debutTour(t, p.cle, round, t.e.pas);
    t.fin('suivant', { ...t.dit(p.cle), round, ...(p.tour ? { nouveau: true } : {}), ...(estInstallation(t.m, p.cle) ? {} : { pc: t.x(p.cle).pc }) }, { annulable: 'dernier' });
    t.entrees.push(...filles);
  },
  sortir: (t, d: { revient?: true }) => {
    const v = vise(t);
    if ((t.x(v).sorti === null) === (d.revient === true)) refuser('rien_a_faire', d.revient ? 'Il est déjà dans le combat.' : 'Il est déjà sorti du combat.', 'vaisseau');
    t.vx(v, 'sorti', d.revient ? null : 'mj');
    t.fin(d.revient ? 'revient' : 'sorti', { ...t.dit(v), motif: 'mj' });
  },
  fuite_regler: (t, d: { a: string; b: string; n: number }) => {
    present(t, d.a, 'a'); present(t, d.b, 'b');
    if (d.a === d.b) refuser('meme_vaisseau', 'Un vaisseau ne se fuit pas lui-même.', 'b');
    t.vx(d.a, `fuite/${d.b}`, d.n);
    t.fin('fuite_reglee', { a: d.a, b: d.b, n: d.n });
    semer(t, d.a);
  },

  agir: (t, d: { action: Exclude<Action, 'tir' | 'vise' | 'toutes' | 'soutien' | 'tenezbon'>; poste?: Poste; contre?: string }) => {
    const v = vise(t);
    enVol(t, v);
    const regle = ACTIONS[d.action];
    if (d.poste !== undefined && d.poste !== regle.poste) refuser('mauvais_poste', 'Cette action est celle d’un autre poste.', 'poste');
    exiger(refusAction(t.m, v, d.action), 'action');
    const par = acteurAuPoste(t, v, regle.poste);
    exiger(refusMembre(t.x(v), par, regle.poste));
    if (d.action === 'fournaise') {
      const { niveau } = valeurAuPoste(t.m, v, 'capitaine', par);
      payer(t, v, d.action, par);
      t.plus(v, 'pc', niveau + 1);
      poserCrise(t, v, CRISE_EQUIPAGE);
      return void t.fin('fournaise', { v, par, pc: niveau + 1, crise: CRISE_EQUIPAGE });
    }
    const action: ActionJet = d.action;
    const valeur = valeurDAction(t.m, v, d.action, par);
    if (sansEffet(valeur, d.action)) refuser('sans_effet', 'Sans effet au niveau 0, ou sans la compétence.', 'action');
    const oppose = regle.jet === 'oppose';
    if (d.contre !== undefined) {
      if (!oppose) refuser('sans_cible', 'Cette action ne vise personne en particulier.', 'contre');
      if (present(t, d.contre, 'contre') === v || estInstallation(t.m, d.contre)) refuser('cible_invalide', 'Il faut viser un autre vaisseau.', 'contre');
    }
    const seuil = difficulte(t.x(v), d.action);
    const tous = regle.jet === 'tous' ? contreTous(t.m, v, d.action as 'fuir' | 'poursuivre') : null;
    const prix = payer(t, v, d.action, par);
    if (d.action === 'controle') t.plus(v, 'controles', 1);
    const nom = poserJet(t, { action, v, difficulte: seuil }, valeur);
    if (d.contre !== undefined) t.val(`/jets/${nom}/contre`, enFace(t, d.contre, action));
    if (tous !== null) {
      t.val(`/jets/${nom}/vs`, Object.fromEntries(tous.map((k) => { const { cle: _cle, ...c } = enFace(t, k, action); return [k, { ...c, ok: false }]; })));
      cocherTous(t, nom);
    }
    t.fin('action_tentee', { v, action: d.action, par, prix, ...(d.contre === undefined ? {} : { contre: d.contre }), attend: totalDe(t.e.jets[nom]!) === null });
    avancer(t, nom);
  },
  tirer: (t, d: { armes: string[]; vise?: true }) => {
    const v = vise(t);
    enVol(t, v);
    const action: Action = d.armes.length > 1 ? 'toutes' : d.vise ? 'vise' : 'tir';
    if (d.vise && d.armes.length > 1) refuser('vise_une_arme', 'Un tir visé se fait avec une seule arme.', 'vise');
    exiger(refusAction(t.m, v, action), 'armes');
    armesNommees(t, v, d.armes, false, 'armes');
    const par = acteurAuPoste(t, v, 'artillerie');
    exiger(refusMembre(t.x(v), par, 'artillerie'));
    const prix = payer(t, v, action, par);
    const auto = !meneParJoueurs(t.m, v);
    for (const a of d.armes) {
      const nom = poserTir(t, v, par, a, { vise: d.vise === true });
      if (auto) { lancerToucher(t, t.e.tirs[nom]!, nom); lancerDegats(t, t.e.tirs[nom]!, nom); }
    }
    t.fin('tir', { ...t.dit(v), action, par, prix, armes: d.armes.map((a) => armesDe(t.m, v).find((x) => x.id === a)!.nom) });
  },
  esquive: (t, d: { arme: string; cible: string }) => {
    const v = vise(t);
    enVol(t, v);
    if (present(t, d.cible, 'cible') === v) refuser('cible_invalide', 'Il faut viser un autre vaisseau.', 'cible');
    exiger(refusAction(t.m, v, 'tir'), 'arme');
    armesNommees(t, v, [d.arme], true, 'arme');
    const par = acteurAuPoste(t, v, 'artillerie');
    exiger(refusMembre(t.x(v), par, 'artillerie'));
    const prix = payer(t, v, 'tir', par);
    const seuil = armesDe(t.m, v).find((a) => a.id === d.arme)!.esquive!;
    const jet = poserJet(t, { action: 'esquive', v: d.cible, difficulte: seuil }, valeurDAction(t.m, d.cible, 'esquive'));
    const nom = poserTir(t, v, par, d.arme, { cible: d.cible, jet });
    t.val(`/jets/${jet}/tir`, nom);
    if (!meneParJoueurs(t.m, v)) lancerDegats(t, t.e.tirs[nom]!, nom);
    t.fin('a_esquiver', { ...t.dit(v, 'de'), arme: t.e.tirs[nom]!.arme.nom, sur: d.cible, par: t.e.jets[jet]!.par, seuil, prix });
    avancer(t, jet);
  },
  devoir: (t) => {
    const v = vise(t);
    enVol(t, v);
    const par = acteurGeneral(t, v);
    t.plus(v, 'pc', 1);
    t.vx(v, `qui/${par}`, 'devoir');
    t.fin('devoir', { v, par });
  },
  depasser: (t, d: { competence?: string; attribut?: string }) => { general(t, 'depasser', DIFFICULTE_DEPASSER, d, null); },
  gerer: (t, d: { crise: string; competence?: string; attribut?: string }) => { general(t, 'crise', DIFFICULTE_CRISE, d, d.crise); },
  soutenir: (t, d: { poste: Poste }) => {
    const v = vise(t);
    enVol(t, v);
    exiger(refusAction(t.m, v, 'soutien'));
    const par = acteurAuPoste(t, v, 'capitaine');
    exiger(refusMembre(t.x(v), par, 'capitaine'));
    payer(t, v, 'soutien', par);
    t.vx(v, 'soutien', d.poste);
    t.fin('soutien', { v, par, poste: d.poste });
  },

  lancer: (t, d: { contre?: string }) => {
    const { nom, j } = jetDe(t);
    const { chemin, c, qui: q } = coteDe(t, nom, j, d.contre);
    const seuil = d.contre === undefined ? j.difficulte : null;
    const de = t.des(d.contre === undefined ? 'action' : `contre.${q}`, 2, 6, c.bonus, { sujet: c.par ?? q, ...(seuil === null ? {} : { seuil }) });
    t.val(`${chemin}/de`, de);
    if (c.dit !== null) t.val(`${chemin}/dit`, null);
    dire_total(t, nom, j, q, de + c.bonus);
  },
  total: (t, d: { total: number }) => { totalDit(t, undefined, d.total); },
  total_contre: (t, d: { contre?: string; total: number }) => {
    const { j } = jetDe(t);
    totalDit(t, d.contre ?? j.contre?.cle ?? refuser('cible_requise', 'Il faut dire de qui est ce total.', 'contre'), d.total);
  },
  effacer_total: (t, d: { contre?: string }) => {
    const { nom, j } = jetDe(t);
    const { chemin, qui: q } = coteDe(t, nom, j, d.contre);
    t.val(`${chemin}/de`, null); t.val(`${chemin}/dit`, null);
    cocherTous(t, nom);
    t.fin('total_efface', { v: q, action: j.action });
  },
  jet_regler: (t, d: { difficulte?: number; niveau?: number; bonus?: number; competence?: string; attribut?: string; contre?: string }) => {
    const { nom, j } = jetDe(t);
    const pose = (champ: string, v: unknown): void => t.val(`/jets/${nom}/${champ}`, v);
    if (d.difficulte !== undefined) { if (j.difficulte === null) refuser('sans_difficulte', 'Ce jet se compare à un autre jet.', 'difficulte'); pose('difficulte', d.difficulte); }
    if (d.competence !== undefined || d.attribut !== undefined) {
      if (j.action !== 'depasser' && j.action !== 'crise') refuser('competence_du_poste', 'La compétence de ce jet est celle du poste.', 'competence');
      const { competence = j.competence ?? undefined, attribut } = d;
      const v = valeurLibre(t.m, j.par, { competence, attribut });
      if ('inconnu' in v) return refuser('valeur_inconnue', 'Ce personnage n’a pas cette valeur sur sa fiche.', v.inconnu);
      for (const champ of ['competence', 'attribut', 'bonus', 'niveau'] as const) pose(champ, v[champ]);
    }
    if (d.niveau !== undefined) pose('niveau', d.niveau);
    if (d.bonus !== undefined) pose('bonus', d.bonus);
    if (d.contre !== undefined) {
      if (j.action !== 'surcharge' && j.action !== 'contremesures') refuser('sans_cible', 'Cette action ne vise personne en particulier.', 'contre');
      if (present(t, d.contre, 'contre') === j.v || estInstallation(t.m, d.contre)) refuser('cible_invalide', 'Il faut viser un autre vaisseau.', 'contre');
      pose('contre', enFace(t, d.contre, j.action));
    }
    cocherTous(t, nom);
    t.fin('jet_regle', { v: j.v, action: j.action, ...(d.contre === undefined ? {} : { contre: d.contre }), ...(d.difficulte === undefined ? {} : { difficulte: d.difficulte }) });
    avancer(t, nom);
  },
  cocher: (t, d: { contre: string; res: boolean }) => {
    const { nom, j } = jetDe(t);
    if (j.vs === null || !Object.hasOwn(j.vs, d.contre)) refuser('pas_adversaire', 'Ce vaisseau n’est pas en face de ce jet.', 'contre');
    t.val(`/jets/${nom}/vs/${d.contre}/ok`, d.res);
    t.fin('coche', { v: j.v, action: j.action, contre: d.contre, res: d.res });
  },
  valider: (t) => {
    const { nom, j } = jetDe(t);
    if (j.vs === null) refuser('pas_contre_tous', 'Ce jet ne se fait pas contre tous.', 'jet');
    valider(t, nom);
  },
  trancher: (t, d: { res: 'fait' | 'rate'; systeme?: string }) => {
    const { nom, j } = jetDe(t);
    if (j.vs !== null) refuser('jet_contre_tous', 'Ce jet se valide vaisseau par vaisseau.', 'jet');
    if (j.action !== 'esquive') return void trancher(t, nom, d.res, d.systeme);
    const tir = t.e.tirs[j.tir!];
    if (tir === undefined || tir.regle !== null) return refuser('tir_regle', 'Ce tir est déjà réglé : changez son règlement.', 'jet');
    // The settlement of the shot is what counts; the roll follows it.
    if (d.res === 'rate') coupSur(t, tir, tir.cible!, undefined);
    t.clore('trancher', t.c.donnees, { dit: { modele: 'swn.espace.esquive_tranchee', donnees: { v: j.v, par: j.par, res: d.res } } });
    reglerTir(t, j.tir!, d.res === 'fait' ? null : tir.cible, undefined);
  },

  tir_lancer: (t) => {
    const { nom, tir } = tirDe(t);
    if (tir.jet !== null) refuser('arme_a_esquiver', 'C’est le pilote visé qui lance.', 'tir');
    lancerToucher(t, tir, nom);
    t.fin('tir_total', { ...t.dit(tir.v), par: tir.par, arme: tir.arme.nom, total: t.e.tirs[nom]!.toucher });
  },
  tir_total: (t, d: { total: number; flak?: number }) => {
    const { nom, tir } = tirDe(t);
    if (tir.jet !== null) refuser('arme_a_esquiver', 'C’est le pilote visé qui lance.', 'tir');
    const plus: Partial<Jet> = { bonus: tir.bonus, sujet: tir.par ?? tir.v };
    t.table('toucher', d.total, plus);
    t.val(`/tirs/${nom}/naturel`, null); t.val(`/tirs/${nom}/toucher`, d.total);
    if (tir.flak) { t.val(`/tirs/${nom}/flak/toucher`, d.flak ?? null); if (d.flak !== undefined) t.table('toucher.flak', d.flak, plus); }
    t.fin('tir_total', { ...t.dit(tir.v), par: tir.par, arme: tir.arme.nom, total: d.total });
  },
  tir_degats: (t, d: { total: number; flak?: number }) => {
    const { nom, tir } = tirDe(t);
    const plus: Partial<Jet> = { sujet: tir.par ?? tir.v };
    t.table('degats', d.total, plus);
    t.val(`/tirs/${nom}/degats`, d.total);
    if (tir.flak) { t.val(`/tirs/${nom}/flak/degats`, d.flak ?? null); if (d.flak !== undefined) t.table('degats.flak', d.flak, plus); }
    apresDegats(t, nom);
  },
  tir_degats_lancer: (t) => {
    const { nom, tir } = tirDe(t);
    if (!lancerDegats(t, tir, nom)) refuser('degats_illisibles', 'Les dégâts de cette arme ne sont pas une formule : dites le total.', 'tir');
    apresDegats(t, nom);
  },
  viser: (t, d: { systeme: string | null }) => {
    const { nom, tir } = tirDe(t);
    if (!tir.vise) refuser('pas_vise', 'Ce tir n’est pas un tir visé.', 'tir');
    t.val(`/tirs/${nom}/systeme`, d.systeme);
    t.fin('vise', { ...t.dit(tir.v), arme: tir.arme.nom });
  },
  regler: (t, d: { sur?: string; installation?: string; rate?: true; systeme?: string }) => {
    const { nom } = tirDe(t);
    if ([d.sur, d.installation, d.rate].filter((v) => v !== undefined).length !== 1) refuser('cible_requise', 'Il faut dire qui est touché, ou que le tir a raté.', 'sur');
    const sur = d.sur ?? d.installation ?? null;
    if (sur !== null) present(t, sur, 'sur');
    if (d.installation !== undefined && !estInstallation(t.m, d.installation)) refuser('pas_dans_ce_combat', 'Ce n’est pas une installation de ce combat.', 'installation');
    reglerTir(t, nom, sur, d.systeme);
  },

  crise_a_la_place: (t, d: { sur: string; systeme?: string; crise?: number; tenez_bon?: true }) => {
    const { nom, tir } = tirDe(t);
    const sur = present(t, d.sur, 'sur');
    if (estInstallation(t.m, sur)) refuser('cible_invalide', 'Une installation n’a pas de crise.', 'sur');
    exiger(d.tenez_bon ? refusTenezBon(t.m, sur) : refusCrise(t.m, sur));
    const coup = coupSur(t, tir, sur, d.systeme);
    reglerEsquive(t, tir, false);
    const evite = Math.min(coup.perdu, t.m.navire(sur)!.coque.pv);
    const x = t.x(sur);
    if (d.tenez_bon) {
      const cap = auPoste(t.m, sur, 'capitaine')!;
      t.faire(sur, 'tenezbon');
      t.vx(sur, `qui/${cap}`, 'capitaine');
      // Said before its turn of this round: at that turn, the captain has already acted.
      if (x.tour_round !== t.e.round) t.vx(sur, 'cap_engage', t.e.round);
    } else if (aNous(t.m, sur)) t.vx(sur, 'acceptee_round', t.e.round);
    else t.plus(sur, 'acceptees', 1);
    const c = poserCrise(t, sur, d.crise, { tir: nom, tenez_bon: d.tenez_bon === true });
    t.val(`/tirs/${nom}/regle`, { sur, perdu: 0, systeme: null, crise: c.nom, evite: { perdu: evite, systeme: coup.systeme } });
    t.fin('crise_a_la_place', { sur, crise: c.k, evite, tenez_bon: d.tenez_bon === true, ...(c.systeme === null ? {} : { systeme: c.systeme }) }, { public: partsCrise(t, sur, c.k) });
  },
  echanger: (t, d: { crise?: number }) => {
    const { nom, sur, crise } = criseDuTir(t);
    const { round, tenez_bon } = t.x(sur).crises[crise] ?? { round: t.e.round, tenez_bon: false };
    oterCrise(t, sur, crise, true);
    const c = poserCrise(t, sur, d.crise, { tir: nom, tenez_bon, round });
    t.val(`/tirs/${nom}/regle/crise`, c.nom);
    t.fin('crise_echangee', { sur, crise: c.k, ...(c.systeme === null ? {} : { systeme: c.systeme }) });
  },
  sans_crise: (t) => {
    const { nom, tir, sur, crise } = criseDuTir(t);
    const c = t.x(sur).crises[crise];
    const { perdu, systeme } = tir.regle!.evite ?? { perdu: 0, systeme: null };
    oterCrise(t, sur, crise, true);
    const x = t.x(sur);
    if (c?.tenez_bon) {
      const cap = Object.entries(x.qui).find(([, p]) => p === 'capitaine')?.[0];
      // The captain is free again, unless the ship has begun another turn since.
      if (x.cap_engage !== 0 || x.tour_pas <= c.pas) {
        t.ecrire({ espace: t.espace, chemin: `/vx/${sur}/faites`, g: 'ensemble', moins: ['tenezbon'] });
        t.vx(sur, 'cap_engage', 0);
        if (cap !== undefined) t.vx(sur, `qui/${cap}`);
      }
    } else if (aNous(t.m, sur)) { if (x.acceptee_round === c?.round) t.vx(sur, 'acceptee_round', 0); }
    else t.plus(sur, 'acceptees', -1);
    const pris = perdu === 0 ? 0 : t.coque(sur, -perdu, tir.par ?? tir.v);
    if (systeme !== null) t.abimer(sur, systeme);
    t.val(`/tirs/${nom}/regle`, { sur, perdu: pris, systeme, crise: null, evite: null });
    t.fin('sans_crise', { ...t.dit(tir.v, 'de'), sur, arme: tir.arme.nom, ...ditCoup(t, sur, pris, systeme) }, { public: partsCoup(t, tir.v, sur, pris) });
  },
  crise: (t, d: { vaisseau: string; crise?: number }) => {
    const v = present(t, d.vaisseau, 'vaisseau');
    const c = poserCrise(t, v, d.crise);
    t.fin('crise', { sur: v, crise: c.k, ...(c.systeme === null ? {} : { systeme: c.systeme }) });
  },
  crise_oter: (t, d: { vaisseau: string; crise: string }) => {
    const v = present(t, d.vaisseau, 'vaisseau');
    const c = t.x(v).crises[d.crise];
    if (c === undefined) return refuser('crise_inconnue', 'Ce vaisseau n’a pas cette crise.', 'crise');
    oterCrise(t, v, d.crise, false);
    t.fin('crise_otee', { sur: v, crise: c.k });
  },

  regler_tour: (t, d: { champ: 'duree' | 'pc' | 'initiative'; valeur: number }) => {
    const v = vise(t);
    if (d.champ === 'pc' && estInstallation(t.m, v)) refuser('sans_pc', 'Une installation n’a pas de PC.', 'champ');
    t.vx(v, d.champ === 'initiative' ? 'init' : d.champ, d.valeur);
    t.fin('regle', { ...t.dit(v), champ: d.champ, valeur: d.valeur });
  },
  effet_oter: (t, d: { vaisseau: string; effet?: string; soutien?: true; malus?: true; contre?: string }) => {
    const v = present(t, d.vaisseau, 'vaisseau');
    const x = t.x(v);
    if ([d.effet, d.soutien, d.malus, d.contre].filter((y) => y !== undefined).length !== 1) refuser('rien_a_faire', 'Il faut dire quel effet retirer.', 'effet');
    if ((d.effet !== undefined && x.effets[d.effet] === undefined) || (d.contre !== undefined && x.contre[d.contre] === undefined)) refuser('effet_inconnu', 'Ce vaisseau n’a pas cet effet.', 'effet');
    if (d.effet !== undefined) t.vx(v, `effets/${d.effet}`);
    else if (d.contre !== undefined) t.vx(v, `contre/${d.contre}`);
    else if (d.soutien) t.vx(v, 'soutien', null);
    else t.vx(v, 'malus', 0);
    t.fin('effet_ote', { v });
  },
};

/** Throws a d8 for each of the tied, again among those still tied, until none is; the highest plays first. */
function relancer(t: Travail, lies: readonly string[]): string[] {
  let groupes = [[...lies]];
  for (let passe = 1; passe <= 32 && groupes.some((g) => g.length > 1); passe += 1) {
    const restent = groupes.filter((g) => g.length > 1).flat();
    const tires = new Map<string, number>();
    const des = t.passe(passe, restent.length);
    restent.forEach((k, i) => tires.set(k, des[i]!));
    groupes = groupes.flatMap((g) => (g.length === 1 ? [g] : [8, 7, 6, 5, 4, 3, 2, 1].map((n) => g.filter((k) => tires.get(k) === n)).filter((x) => x.length > 0)));
  }
  return groupes.flat();
}

/** The acute crises nobody dealt with strike: the breach takes its d10 with no armour, the others are said and the GM applies them. */
function nouveauRound(t: Travail, round: number): void {
  for (const v of ordre(t.m)) {
    for (const nom of crisesEchues(t.x(v), round)) {
      const { k } = t.x(v).crises[nom]!;
      const n = t.m.navire(v);
      oterCrise(t, v, nom, false);
      const perdu = k === CRISE_BRECHE && n !== null && !horsJeu(t.m, v) ? t.coque(v, -t.des('breche', desDeBreche(n), 10, 0), v) : 0;
      t.clore('crise_oter', { vaisseau: v, crise: nom }, {
        dit: { modele: 'swn.espace.crise_echue', donnees: { sur: v, crise: k, ...(k === CRISE_BRECHE ? ditCoup(t, v, perdu, null) : {}) } }, public: partsCoup(t, null, v, perdu),
      });
    }
  }
}

/** A general action with a roll: any skill, and the whole turn of who does it. */
function general(t: Travail, action: 'depasser' | 'crise', seuil: number, d: { competence?: string; attribut?: string }, crise: string | null): void {
  const v = vise(t);
  enVol(t, v);
  const k = crise === null ? undefined : t.x(v).crises[crise];
  if (crise !== null && k === undefined) refuser('crise_inconnue', 'Ce vaisseau n’a pas cette crise.', 'crise');
  const plus = { action, v, difficulte: seuil, crise };
  let nom: string;
  if (action === 'crise' && !meneParJoueurs(t.m, v)) {
    const { bonus } = valeurAuPoste(t.m, v, 'capitaine');
    nom = poserJet(t, plus, { bonus, niveau: 0, par: null });
  } else {
    const par = acteurGeneral(t, v);
    const valeur = valeurLibre(t.m, par, d);
    if ('inconnu' in valeur) return refuser('valeur_inconnue', 'Ce personnage n’a pas cette valeur sur sa fiche.', valeur.inconnu);
    t.vx(v, `qui/${par}`, action);
    nom = poserJet(t, { ...plus, competence: valeur.competence, attribut: valeur.attribut }, valeur);
  }
  const j = t.e.jets[nom]!;
  t.fin('action_tentee', { v, action, par: j.par, prix: 0, ...(k === undefined ? {} : { crise: k.k }), attend: totalDe(j) === null });
  avancer(t, nom);
}

function dire_total(t: Travail, nom: string, j: JetEspace, v: string, valeur: number): void {
  cocherTous(t, nom);
  t.fin('total', { v, action: j.action, total: valeur });
  avancer(t, nom);
}
function totalDit(t: Travail, contre: string | undefined, valeur: number): void {
  const { nom, j } = jetDe(t);
  const { chemin, c, qui: q } = coteDe(t, nom, j, contre);
  t.table(contre === undefined ? 'action' : `contre.${q}`, valeur, { sujet: c.par ?? q, ...(contre === undefined && j.difficulte !== null ? { seuil: j.difficulte } : {}) });
  t.val(`${chemin}/dit`, valeur);
  dire_total(t, nom, j, q, valeur);
}
function apresDegats(t: Travail, nom: string): void {
  const tir = t.e.tirs[nom]!;
  t.fin('tir_degats', { ...t.dit(tir.v), par: tir.par, arme: tir.arme.nom, total: tir.degats });
  if (tir.jet !== null && Object.hasOwn(t.e.jets, tir.jet)) avancer(t, tir.jet);
}

// ---- The sentences.

const NOMS_ACTION: Record<Action | ActionJet, string> = {
  evasives: 'manœuvre d’évitement', fuir: 'fuite', poursuivre: 'poursuite', tir: 'tir', vise: 'tir visé', toutes: 'toutes les armes', booster: 'booster les moteurs',
  controle: 'contrôle des dégâts', reparations: 'réparations d’urgence', surcharge: 'surcharge des systèmes', contremesures: 'contre-mesures', fantome: 'écho fantôme',
  soutien: 'soutien', tenezbon: 'tenez bon', fournaise: 'dans la fournaise', depasser: 'se dépasser', crise: 'gérer une crise', esquive: 'esquive',
};
const NOMS_POSTE: Record<Poste, string> = { passerelle: 'la passerelle', artillerie: 'l’artillerie', ingenierie: 'l’ingénierie', comms: 'les comms', capitaine: 'le capitaine' };
const NOMS_VUE: Record<VueParticipant, string> = { portrait: 'montré avec son nom', silhouette: 'montré en silhouette', cache: 'caché' };
const MOTIFS_SORTIE: Record<string, string> = { duree: 'son temps est écoulé', fuite: 'il a semé tout le monde', mj: 'à la main' };
const REGLAGES: Record<string, string> = { duree: 'présence', pc: 'PC', initiative: 'initiative' };

/** The data of the sentences: each template has its own few. */
interface DonneesDit {
  v?: string; nom_v?: string; de?: string; nom_de?: string; sur?: string; nom_sur?: string; par?: string | null; contre?: string; a: string; b: string; n: number;
  action: Action | ActionJet; total?: number | null; prix: number; attend?: boolean; points?: number; systeme?: string; crise?: NumeroCrise; seuil: number; res: unknown;
  init?: number | null; ordre: (string | { v: string; init: number })[]; round: number; nouveau?: boolean; pc?: number; motif: string; vue: VueParticipant; battus: string[];
  arme: string; armes: string[]; poste: Poste; brut?: number | null; perdu: number; reste?: number; max: number; classe?: string; evite: number; tenez_bon?: boolean;
  champ: string; valeur: number; difficulte?: number; camp?: string;
}

/** The sentences of the journal (§ 3.8): the same on the screen and for an agent. */
function dire(dit: Dit, noms: Noms): string {
  const d = dit.donnees as unknown as DonneesDit;
  const nom = (cle: string | null | undefined, ecrit?: string): string => ecrit ?? noms[cle ?? ''] ?? 'Un vaisseau';
  const v = nom(d.v, d.nom_v);
  const sur = nom(d.sur, d.nom_sur);
  const parQui = d.par != null && noms[d.par] !== undefined ? noms[d.par]! : null;
  const qui = parQui === null ? v : `${v}, ${parQui}`;
  const tireur = `${nom(d.de, d.nom_de)}${parQui === null ? '' : ` (${parQui})`}`;
  const action = NOMS_ACTION[d.action];
  const crise = d.crise === undefined ? 'crise' : `« ${CRISES[d.crise].nom} »`;
  const touche = d.systeme === undefined ? '' : `, système touché : ${d.systeme}`;
  const coque = d.reste === undefined ? '' : `, il en reste ${d.reste} sur ${d.max}${d.reste > 0 ? '' : d.classe === 'chasseur' ? ' : détruit' : ' : désemparé'}`;
  switch (dit.modele.slice('swn.espace.'.length)) {
    case 'entre': return `${v} entre dans le combat${d.init == null ? '' : `, initiative ${d.init}`}.`;
    case 'retire': return `${v} n’est plus dans ce combat.`;
    case 'vue': return `${v} : ${NOMS_VUE[d.vue]}.`;
    case 'initiative': return `${v} : initiative ${d.init}.`;
    case 'departage': return `Égalité départagée : ${d.ordre.map((k) => nom(k as string)).join(', puis ')}.`;
    case 'debut': return `Le combat spatial commence, round 1 : ${v} joue en premier.`;
    case 'suivant': return `${d.nouveau ? `Round ${d.round} : ` : ''}${v} joue${d.pc === undefined ? '' : ` (${d.pc} PC)`}.`;
    case 'sorti': return `${v} sort du combat : ${MOTIFS_SORTIE[d.motif] ?? d.motif}.`;
    case 'revient': return `${v} revient dans le combat.`;
    case 'fuite_reglee': return `Avance réglée à la main : ${nom(d.a)} sur ${nom(d.b)}, ${d.n} sur ${FUITE_MAX}.`;
    case 'fournaise': return `${qui} : dans la fournaise, +${d.pc} PC et une crise, ${crise}.`;
    case 'action_tentee': return `${qui} : ${action}${d.crise === undefined ? '' : ` ${crise}`}${d.contre === undefined ? '' : ` contre ${nom(d.contre)}`}${d.attend ? ', total attendu' : ''}${d.prix > 0 ? ` (−${d.prix} PC)` : ''}.`;
    case 'action_reussie': {
      const effet = d.points !== undefined ? `, +${d.points} PV de coque` : d.systeme !== undefined ? `, système réparé : ${d.systeme}` : d.crise !== undefined ? `, ${crise} est réglée` : '';
      return `${qui} : ${action}, réussi${d.total == null ? '' : ` (${d.total})`}${effet}.`;
    }
    case 'action_ratee': return `${qui} : ${action}, raté${d.total == null ? '' : ` (${d.total})`}.`;
    case 'fuite': {
      const eux = d.battus.map((k) => nom(k)).join(', ');
      return `${qui} : ${action}, ${eux === '' ? 'personne n’est battu' : d.action === 'fuir' ? `+1 d’avance sur ${eux}` : `−1 d’avance pour ${eux}`}.`;
    }
    case 'tir': return `${qui} : ${action}, ${d.armes.join(', ')}${d.prix > 0 ? ` (−${d.prix} PC)` : ''}.`;
    case 'a_esquiver': return `${nom(d.de, d.nom_de)} tire sur ${sur} (${d.arme}) : esquive à ${d.seuil}${parQui === null ? '' : `, ${parQui} lance`}${d.prix > 0 ? ` (−${d.prix} PC)` : ''}.`;
    case 'esquive': return `${sur} esquive le tir (${d.arme}).`;
    case 'esquive_tranchee': return `${qui} : esquive ${d.res === 'fait' ? 'réussie' : 'ratée'}.`;
    case 'devoir': return `${qui} fait son devoir : +1 PC.`;
    case 'soutien': return `${qui} soutient ${NOMS_POSTE[d.poste]} : −2 PC sur la prochaine action.`;
    case 'total': return `${v} : ${action}, total ${d.total}.`;
    case 'total_efface': return `${v} : ${action}, total effacé.`;
    case 'jet_regle': return `${v} : ${action}${d.contre === undefined ? '' : ` contre ${nom(d.contre)}`}, jet réglé${d.difficulte === undefined ? '' : `, difficulté ${d.difficulte}`}.`;
    case 'coche': return `${v} : ${action}, ${nom(d.contre)} ${d.res === true ? 'est battu' : 'n’est pas battu'}.`;
    case 'tir_total': return `${qui} : ${d.arme}, toucher ${d.total}.`;
    case 'tir_degats': return `${qui} : ${d.arme}, dégâts ${d.total}.`;
    case 'vise': return `${v} : ${d.arme}, système visé choisi.`;
    case 'touche': return `${tireur} touche ${sur} avec ${d.arme}${d.brut == null ? '' : ` : ${d.brut} de dégâts`}, −${d.perdu} PV de coque${coque}${touche}.`;
    case 'rate': return `${tireur} rate son tir (${d.arme}).`;
    case 'crise_a_la_place': return `${sur} : ${d.tenez_bon ? '« Tenez bon ! », ' : ''}une crise au lieu de ${d.evite} PV de coque, ${crise}${touche}.`;
    case 'crise_echangee': return `${sur} : une autre crise pour ce coup, ${crise}${touche}.`;
    case 'sans_crise': return `${sur} encaisse le coup au lieu de la crise : −${d.perdu} PV de coque${coque}${touche}.`;
    case 'crise': return `${sur} : crise, ${crise}${touche}.`;
    case 'crise_otee': return `${sur} : ${crise} n’est plus là.`;
    case 'crise_echue': return d.reste === undefined ? `${sur} : personne n’a réglé ${crise}, elle frappe.` : `${sur} : personne n’a réglé ${crise}, −${d.perdu} PV de coque${coque}.`;
    case 'regle': return `${v} : ${REGLAGES[d.champ] ?? d.champ} ${d.champ === 'duree' && d.valeur === 0 ? 'sans limite' : d.valeur} (à la main).`;
    case 'a_retirer': return `${v} ne devrait pas être là : le retirer du combat.`;
    case 'a_finir': return d.camp === 'ennemi' ? 'Il n’y a plus d’adversaire en jeu : finir le combat.' : 'Il n’y a plus de vaisseau des joueurs en jeu : finir le combat.';
    case 'effet_ote': return `${v} : effet retiré.`;
    default: return `${v} : changé.`;
  }
}

// ---- What the players see.

/**
 * What the table sees of a space fight (§ 8.2): the round, the order, whose turn it is. No figure of any ship. A ship is named
 * by its public id, or by its name in this episode when it is a shape; `null` for a shape that has none. Whoever is hidden is
 * not in the order, and neither is an installation: when one of them plays, `tour` is `null` and `a_suivre` is true.
 */
export const schemaVueEspace = z.strictObject({
  phase: z.enum(['preparation', 'cours']), round: z.int().min(0),
  /** The index in `ordre` of the one who plays. */
  tour: z.int().min(0).nullable(), a_suivre: z.boolean(),
  ordre: z.array(z.strictObject({ qui: z.string().regex(MOTIF_NOM_TIRE).nullable(), a_nous: z.boolean(), sorti: z.boolean() })),
});
/** What the table sees of a space fight. */
export type VueEspace = z.infer<typeof schemaVueEspace>;

/** The episode an own state belongs to: a view is handed the state, not its key. */
const episodeDe = (l: L, e: EtatEspace): string => cleDe(l.espaces('episode:').find((s) => l.etat(s) === e) ?? 'episode:');

function vue(e: EtatEspace, l: L): VueEspace {
  const m = new Combat(l, e);
  const episode = episodeDe(l, e);
  const montres = ordre(m).filter((k) => !estInstallation(m, k) && e.vx[k]!.vue !== 'cache');
  const i = e.phase === 'cours' ? montres.indexOf(e.courant ?? '') : -1;
  return {
    phase: e.phase, round: e.round, tour: i < 0 ? null : i, a_suivre: e.phase === 'cours' && i < 0,
    ordre: montres.map((k) => ({ qui: nomDeTable(l, e, episode, k), a_nous: aNous(m, k), sorti: horsJeu(m, k) })),
  };
}

/** What someone aboard reads besides: whether it is their ship's turn, its points, and the totals that wait for them. */
export interface VueMembre {
  qui: string; vaisseau: string; a_nous_de_jouer: boolean; pc: number; a_agi: string | null;
  jets: { jet: string; action: ActionJet; bonus: number; difficulte: number | null }[];
  tirs: { tir: string; arme: string; bonus: number; degats: string; attend: 'toucher' | 'degats' }[];
}
function vuePour(e: EtatEspace, l: L, tenus: readonly string[]): VueMembre[] | null {
  const m = new Combat(l, e);
  const out = tenus.flatMap((cle): VueMembre[] => {
    const v = navireDe(m, cle);
    const [moi, bord] = [l.participant(cle)?.pid, v === undefined ? undefined : l.participant(v)?.pid];
    if (v === undefined || moi === undefined || bord === undefined || !meneParJoueurs(m, v)) return [];
    const x = e.vx[v]!;
    return [{
      qui: moi, vaisseau: bord, a_nous_de_jouer: e.phase === 'cours' && e.courant === v, pc: x.pc, a_agi: x.qui[cle] ?? null,
      jets: Object.entries(e.jets).filter(([, j]) => j.par === cle && j.res === null && totalDe(j) === null).map(([jet, j]) => ({ jet, action: j.action, bonus: j.bonus, difficulte: j.difficulte })),
      tirs: Object.entries(e.tirs).filter(([, x2]) => x2.par === cle && x2.regle === null && (x2.degats === null || (x2.toucher === null && x2.jet === null)))
        .map(([tir, x2]) => ({ tir, arme: x2.arme.nom, bonus: x2.bonus, degats: x2.arme.degats, attend: x2.toucher === null && x2.jet === null ? 'toucher' : 'degats' })),
    }];
  });
  return out.length === 0 ? null : out;
}

// ---- What the app suggests, and what a new start puts back.

/** What the app proposes and never does alone: a ship that was sabotaged stays out; the fight is over when one side is gone. */
function propositions(l: L, espace: string): Proposition[] {
  const e = l.etat<EtatEspace>(espace);
  if (e === undefined) return [];
  const m = new Combat(l, e);
  if (e.phase === 'preparation') {
    const compteurs = l.etat<EtatFil>('fil')?.compteurs ?? {};
    return Object.entries(e.vx).filter(([, x]) => x.absent_si !== null && (compteurs[x.absent_si]?.valeur ?? 0) >= 1).map(([v]) => ({
      cle: `absent.${v}`, dit: { modele: 'swn.espace.a_retirer', donnees: { v } },
      commande: { sorte: `${MODULE_ESPACE}:composer`, forme: commandes.composer.forme, espace, donnees: { retirer: v } } satisfies CommandeEnvoyee,
    }));
  }
  const restent = enJeu(m).filter((k) => !estInstallation(m, k));
  const [eux, nous] = [restent.filter((k) => campDe(m, k) === 'ennemi'), restent.filter((k) => aNous(m, k))];
  if (eux.length > 0 && nous.length > 0) return [];
  return [{
    cle: 'finir', dit: { modele: 'swn.espace.a_finir', donnees: { camp: eux.length === 0 ? 'ennemi' : 'joueurs' } },
    commande: { sorte: `${MODULE_SOCLE}:episode_clore`, forme: 1, donnees: { cle: cleDe(espace) } },
  }];
}

/**
 * What « remettre le combat au départ » puts back (`table/socle:remettre`, marker `debut`): the fight and every ship that is
 * not the players'. Theirs is not in the list: what it lost stays lost, unless the GM adds it.
 */
export function espacesARemettre(l: Lecture<unknown>, espace: string): string[] {
  const e = l.etat<EtatEspace>(espace);
  if (e === undefined) return [espace];
  const m = new Combat(l, e);
  return [espace, ...Object.keys(e.vx).filter((k) => m.navire(k) !== null && !aNous(m, k)).map(entite)];
}

// ---- What a player may send.

/** Orders come from someone aboard, at the turn of their ship; a total, from the one whose roll it is. */
function verifierJoueur(l: L, c: Commande, tenus: readonly string[]): boolean {
  const { pour } = c.acteur;
  const e = c.espace === undefined ? undefined : l.etat<EtatEspace>(c.espace);
  if (pour === undefined || e === undefined || !tenus.includes(pour)) return false;
  const d = c.donnees as { vaisseau?: string; installation?: string; jet?: string; tir?: string };
  if (d.jet !== undefined) return Object.hasOwn(e.jets, d.jet) && e.jets[d.jet]!.par === pour;
  if (d.tir !== undefined) return Object.hasOwn(e.tirs, d.tir) && e.tirs[d.tir]!.par === pour;
  const m = new Combat(l, e);
  const v = navireDe(m, pour);
  return v !== undefined && e.phase === 'cours' && e.courant === v && meneParJoueurs(m, v) && d.installation === undefined && (d.vaisseau === undefined || d.vaisseau === v);
}

/** The episode module of the space fight. */
export const espace: ModuleSeance<EtatEspace, ContexteEspace> = {
  cle: MODULE_ESPACE, role: 'episode', regles: REGLES, forme: FORME,
  commandes, chemins: [],
  vide: () => etatVide({}),
  naitre: (l, element) => naitre(l as L, element),
  valider: (brut) => {
    const r = schemaEtatEspace.safeParse(brut);
    return r.success ? { etat: r.data } : { erreur: { chemin: `/${r.error.issues[0]!.path.map(String).join('/')}`, raison: r.error.issues[0]!.message } };
  },
  migrer: (e) => e as EtatEspace,
  decider: (l, c, hasard): Decision => {
    const nom = c.sorte.slice(MODULE_ESPACE.length + 1);
    if (!Object.hasOwn(gestes, nom) || l.etat(c.espace!) === undefined) return { refus: { code: 'commande_inconnue', raison: 'Ce combat ne connaît pas ce geste.' } };
    const t = new Travail(l as L, c.espace!, c, hasard);
    try {
      const suites = gestes[nom as NomCommande](t, c.donnees as never);
      return { entrees: t.entrees, ...(suites ? { suites } : {}) };
    } catch (e) {
      if (e instanceof Refuse) return { refus: e.refus };
      throw e;
    }
  },
  verifierJoueur: (l, c, tenus) => verifierJoueur(l as L, c, tenus),
  /** The ships, and the player characters: the core lets a player send a command here for one of those. */
  participants: (e) => [...Object.keys(e.vx).filter((k) => e.vx[k]!.fixe === null), ...Object.keys(e.joueurs)],
  vues: (e) => Object.fromEntries(Object.entries(e.vx).filter(([, x]) => x.fixe === null).map(([k, x]) => [k, x.vue])),
  vue: (e, l) => vue(e, l as L), schemaVue: schemaVueEspace,
  vuePour: (e, l, tenus) => vuePour(e, l as L, tenus),
  propositions: (l, s) => propositions(l as L, s),
  dire,
};
