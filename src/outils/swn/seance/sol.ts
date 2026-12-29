import { z } from 'zod';

import { analyserDes, initiative as lancerInitiative, lancer, type Fiche } from '../personnages/index.js';
import {
  refParticipant, type Commande, type CommandeEnvoyee, type Decision, type DefCommande, type ElementLu, type EntreeDecidee, type Hasard, type Lecture,
  type ModuleSeance, type Naissance, type Noms, type ParticipantNe, type Proposition,
} from '../../table/seance/contrat.js';
import { appliquerEcart, type Ecart } from '../../table/seance/ecarts.js';
import {
  CLE_PARTICIPANT_MAX, MODULE_SOCLE, MOTIF_FORMULE, MOTIF_NOM_TIRE, schemaJetPublic, schemaPid, VUES_PARTICIPANT,
  type De, type Dit, type Jet, type JetPublic, type Mesure, type PartLue, type VueParticipant,
} from '../../table/seance/entree.js';
import type { EtatFil } from '../../table/seance/types-fil.js';
import { deNom } from '../../table/seance/nommer.js';
import { schemaLigneRencontre, schemaRencontre, type LigneRencontre } from './elements-sol.js';
import {
  armeDe, BORNES_EFFORT, BORNES_PV as BORNES_PV_PJ, CLE_PJ, durableConsommer, ecartStock, effortLibre, ficheDeSeance, objetDeLigne,
  type ContextePj, type EtatPj,
} from './pj.js';
import {
  coup, debout, declencheursAtteints, ecartsAction, ecartsDeclencheur, ecartsReglages, empechement, membresDe, MEMBRES_MAX, MESURE_PV_PERDUS, MODULE_PNJ,
  MOTIF_MEMBRE, profilEnJeu, type ContextePnj, type EtatPnj, type MomentPnj, type ProfilEnJeu,
} from './pnj.js';
import type { EffetProfil, Formule } from './types-profil.js';

/**
 * The episode module of a fight on the ground (session model § 5.3): `swn/sol`. Its state holds the order, the turn, the shots to
 * settle, what waits for a choice, the states laid, the smoke. Hit points, Effort and resources stay in the entities.
 *
 * What it never does: say that a shot hits. The app rolls and adds; THE GM settles each shot, chooses who is in a blast and
 * what each one takes, and reads morale. One roll only is judged here, because the rule belongs to the player: the
 * defensive reroll (`relanceTouche`), whose result the GM still has to settle, as for a blow a character cancels or absorbs.
 *
 * A name drawn here (a shot, its settlement, something that waits, a state, a cloud) is kept BARE, as the core drew it: that is
 * what lets a command follow the entry that drew it (`DefCommande.suit`), and go away with it when it is undone.
 */
export const CLE_SOL = 'swn/sol';
const PREFIXE_EPISODE = 'episode:';

/** What the module reads of the package: the characters' catalogue, and the profiles with their weapons. */
export type ContexteSol = ContextePj & ContextePnj;

// ───────────────────────────────────────────────────────────── the state

const cleP = z.string().min(1).max(CLE_PARTICIPANT_MAX);
const membre = z.string().regex(MOTIF_MEMBRE);
const nomTire = z.string().regex(MOTIF_NOM_TIRE);
const parNom = <T extends z.ZodType>(valeur: T) => z.record(nomTire, valeur);

/** When a state ends by itself: at a moment of a turn, or when a round begins (`round`); both: at that moment, from that round on. */
const fin = z.strictObject({
  round: z.int().min(1).optional(),
  quand: z.enum(['debut_tour_cible', 'fin_tour_cible', 'fin_tour_source', 'combat', 'scene']).optional(),
});
const modificateurs = z.array(z.strictObject({ sur: z.enum(['ca', 'toucher', 'degats', 'deplacement', 'sauvegarde', 'action']), valeur: z.int() })).max(6);
const cleEtat = z.string().max(64).regex(/^[a-z0-9][a-z0-9_-]*$/);
/** A state as it will be laid: its key, its name, what it does in words. `modificateurs` are SHOWN; no roll reads them. */
const etatAPoser = z.strictObject({ etat: cleEtat, nom: z.string().min(1).max(80), dit: z.string().max(300).optional(), modificateurs: modificateurs.optional(), fin: fin.nullable() });
type EtatAPoser = z.infer<typeof etatAPoser>;

const EFFETS_DEFENSE = ['relance', 'annule', 'absorbe'] as const;
/** The key an ability used once per scene has in the state of a character (`usages`): the shape `swn/pj:usage` takes. */
const cleUsage = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
/**
 * What answering a blow costs: Effort, the one use of the scene, or both. It is written in the answer, because the settlement made
 * anew takes the place of the first one and of its answer: it pays again what they had paid.
 */
const cout = z.strictObject({ effort: z.strictObject({ n: z.int().min(1).max(9), duree: z.enum(['scene', 'jour']) }).optional(), usage: cleUsage.optional() });
export type CoutDefense = z.infer<typeof cout>;
/** What a reroll costs when nothing else is said. */
const COUT_RELANCE: CoutDefense = { effort: { n: 1, duree: 'scene' } };
const reponse = { pouvoir: z.string().min(1).max(64), nom: z.string().min(1).max(200), touche: z.boolean() };
const reactionJouee = z.union([
  z.strictObject({
    ...reponse, de: z.int().min(1).max(20), total: z.int(), ca: z.int(),
    /** The least the shot can do; 0 when it misses. */
    degats: z.int().min(0),
    /** Absent: `COUT_RELANCE`. */
    cout: cout.optional(),
  }),
  /** A blow cancelled or absorbed: `absorbe` is what it took off, `degats` what is left of it, `touche` whether anything is. */
  z.strictObject({ ...reponse, effet: z.enum(['annule', 'absorbe']), absorbe: z.int().min(0), degats: z.int().min(0), cout }),
]);
type ReactionJouee = z.infer<typeof reactionJouee>;
/** The answer to a settled shot: `pouvoir: null` when it was declined; else what it makes of the shot. */
const reaction = z.union([z.strictObject({ pouvoir: z.null() }), reactionJouee]);
/** How a shot was settled. `cle` is the name of THIS settlement: an answer names it, so that it goes away with it. */
const regle = z.strictObject({
  cle: nomTire, res: z.enum(['applique', 'rate']), sur: cleP.nullable(), membre: membre.nullable(),
  degats: z.int().min(0), perdu: z.int().min(0), round: z.int().min(0), reaction: reaction.nullable(),
});
/** A shot. `toucher` and `degats` are totals, `null` until they are known; `naturel` is the die when the app rolled it. */
const tir = z.strictObject({
  de: cleP, membre: membre.nullable(), arme: z.string().nullable(), nom: z.string().nullable(), formule: z.string().nullable(), bonus: z.int().nullable(),
  toucher: z.int().nullable(), naturel: z.int().min(1).max(20).nullable(), degats: z.int().min(0).nullable(), round: z.int().min(0), regle: regle.nullable(),
});
export type Tir = z.infer<typeof tir>;

const SAUVEGARDES = ['physique', 'evasion', 'mentale'] as const;
type Sauvegarde = (typeof SAUVEGARDES)[number];
const aCote = z.strictObject({ metres: z.int().min(1).max(10), direction: z.int().min(1).max(8) });
/** Someone in an area: `jet` is their save when it is known, `seuil` what they must reach. */
const cibleZone = z.strictObject({ qui: cleP, membre: membre.nullable(), jet: z.int().nullable(), seuil: z.int().nullable() });
type CibleZone = z.infer<typeof cibleZone>;
/** What waits for the GM: an area thrown (a grenade, or an action of a profile), or creatures called and not entered yet. */
const attente = z.discriminatedUnion('genre', [
  z.strictObject({
    genre: z.enum(['grenade', 'action']), de: cleP, membre: membre.nullable(), nom: z.string(), action: z.string().nullable(),
    total: z.int().nullable(), a_cote: aCote.nullable(), formule: z.string().nullable(), degats: z.int().min(0).nullable(),
    sauvegarde: z.enum(SAUVEGARDES).nullable(), etats: z.array(etatAPoser).max(8), cibles: z.array(cibleZone).max(32), round: z.int().min(0),
  }),
  z.strictObject({ genre: z.literal('invocation'), de: cleP, action: z.string(), nom: z.string(), profil: z.string(), nombre: z.int().min(1).max(MEMBRES_MAX), round: z.int().min(0) }),
]);
type Zone = Exclude<z.infer<typeof attente>, { genre: 'invocation' }>;

const ligne = z.strictObject({
  /** The initiative and the die it comes from; `de` is `null` when the total was corrected by hand. */
  init: z.int().min(0).nullable(), de: z.int().min(1).max(8).nullable(),
  /** The place among those of the same initiative and the same side of the table, once it was decided. */
  rang: z.int().min(0).nullable(),
  present: z.boolean(), vue: z.enum(VUES_PARTICIPANT),
  /** The order of entry, the last word of the order: an object keeps no order one may rely on. */
  saisie: z.int().min(1),
  arme: z.string().optional(), portrait: z.string().optional(),
});
type Ligne = z.infer<typeof ligne>;

/**
 * The state of a fight on the ground, shape 1.
 *
 * - `pas` counts the turns passed: « next turn » says which one it leaves, so that two touches never skip a turn.
 * - `lignes`: who is in, by participant key. `renforts`: prepared lines that have not entered yet, by line key.
 * - `tirs`, `attentes`, `etats`, `nuages`: by drawn name.
 * - `moral`: the last loss that calls for a morale test, by group: at the first one (1), at half (2). Each is proposed once.
 */
export const schemaEtatSol = z.strictObject({
  phase: z.enum(['preparation', 'cours']), round: z.int().min(0), pas: z.int().min(0), courant: cleP.nullable(),
  lignes: z.record(cleP, ligne),
  renforts: z.record(z.string(), schemaLigneRencontre),
  tirs: parNom(tir),
  attentes: parNom(attente),
  etats: parNom(etatAPoser.extend({ sur: cleP, membre: membre.nullable(), de: cleP.nullable(), pas: z.int().min(0), round: z.int().min(0) })),
  nuages: parNom(z.strictObject({ de: cleP, nom: z.string(), rounds: z.int().min(1).max(99) })),
  moral: z.record(cleP, z.strictObject({ seuil: z.literal([1, 2]), perte_round: z.int().min(0), teste: z.boolean() })),
});
/** The state of a fight on the ground. */
export type EtatSol = z.infer<typeof schemaEtatSol>;

const VIDE: EtatSol = { phase: 'preparation', round: 0, pas: 0, courant: null, lignes: {}, renforts: {}, tirs: {}, attentes: {}, etats: {}, nuages: {}, moral: {} };

/** The states the tool names itself. A profile brings others, with their name. */
export const ETATS_SOL: Readonly<Record<string, { nom: string; dit: string }>> = {
  sonne: { nom: 'Sonné', dit: 'Perd sa prochaine action.' },
  a_terre: { nom: 'Blessure mortelle', dit: 'Hors de combat ; il reste six rounds pour le stabiliser.' },
  en_feu: { nom: 'En feu', dit: 'Brûle tant que rien ne l\'éteint.' },
  a_couvert: { nom: 'À couvert', dit: 'Plus difficile à toucher.' },
};
/** Stunned: until the end of its NEXT turn. Stunned during its own, it keeps it until the one after. */
const SONNE: EtatAPoser = { etat: 'sonne', ...ETATS_SOL.sonne!, fin: { quand: 'fin_tour_cible' } };
/** Six rounds to stabilise a character at 0 hit points. */
export const ROUNDS_A_TERRE = 6;
/** The rounds a smoke lasts. */
export const ROUNDS_FUMEE = 3;
/** A morale reminder goes away two rounds after the loss. */
export const ROUNDS_RAPPEL_MORAL = 2;

// ───────────────────────────────────────────────────────────── reading a fight

type Lu = Pick<Lecture<ContexteSol>, 'etat' | 'participant'>;
const entite = (cle: string): string => `entite:${cle}`;
const filDe = (l: Lu): EtatFil | undefined => l.etat<EtatFil>('fil');
export const estPj = (l: Lu, cle: string): boolean => l.participant(cle)?.genre === CLE_PJ;
const estPnj = (l: Lu, cle: string): boolean => l.participant(cle)?.genre === MODULE_PNJ;
const pjDe = (l: Lu, cle: string): EtatPj | undefined => (estPj(l, cle) ? l.etat<EtatPj>(entite(cle)) : undefined);

/** Whether a member of a squad was taken out of it to live on its own (`participant_garder`): it is then a participant. */
const parti = (l: Lu, cle: string, m: string): boolean => filDe(l)?.participants[`${cle}.${m}`]?.retire === false;
/**
 * A squad AS IT COUNTS in the fight: a member who was taken out of it is no longer of it, even before `detacher` has written
 * so. Every headcount, every blow and every shot of this module reads this.
 */
export function pnjEnCombat(l: Lu, cle: string): EtatPnj | undefined {
  const e = estPnj(l, cle) ? l.etat<EtatPnj>(entite(cle)) : undefined;
  if (!e || !membresDe(e).some((m) => parti(l, cle, m))) return e;
  return { ...e, membres: Object.fromEntries(Object.entries(e.membres).filter(([m]) => !parti(l, cle, m))) };
}

/** The number a sentence gives to a member: none for one who is alone of its kind, so that a named opponent is only its name. */
const numeroDe = (l: Lu, cle: string, m: string | null | undefined): string | null => {
  const e = m == null ? undefined : l.etat<EtatPnj>(entite(cle));
  return e?.membres !== undefined && membresDe(e).length > 1 ? m! : null;
};

/** Whether it takes a turn: a character who is there, even at 0 hit points; a group that has someone standing. */
export function peutJouer(l: Lu, etat: EtatSol, cle: string): boolean {
  if (!etat.lignes[cle]?.present) return false;
  if (estPj(l, cle)) return true;
  const e = pnjEnCombat(l, cle);
  return e !== undefined && debout(e).length > 0;
}

/** All who are there, in the order of the fight: initiative, then the characters first, then what was decided, then the entry. */
export function tousDansLOrdre(l: Lu, etat: EtatSol): string[] {
  const v = (cle: string): Ligne => etat.lignes[cle]!;
  return Object.keys(etat.lignes).filter((c) => v(c).present).sort((a, b) =>
    (v(b).init ?? 0) - (v(a).init ?? 0) || Number(estPj(l, b)) - Number(estPj(l, a)) || (v(a).rang ?? 99) - (v(b).rang ?? 99) || v(a).saisie - v(b).saisie);
}
/** Those who take a turn, in order. */
export const ordreDe = (l: Lu, etat: EtatSol): string[] => tousDansLOrdre(l, etat).filter((c) => peutJouer(l, etat, c));

/** Those of the same initiative and the same side of the table, never at 0: `tranche` once their order was decided. */
export function egalites(l: Lu, etat: EtatSol): { init: number; cles: string[]; tranche: boolean }[] {
  const groupes = new Map<string, string[]>();
  for (const cle of tousDansLOrdre(l, etat)) {
    const init = etat.lignes[cle]!.init ?? 0;
    if (init > 0) groupes.set(`${init}.${estPj(l, cle)}`, [...groupes.get(`${init}.${estPj(l, cle)}`) ?? [], cle]);
  }
  return [...groupes.values()].filter((g) => g.length > 1).map((cles) => {
    const rangs = cles.map((c) => etat.lignes[c]!.rang);
    return { init: etat.lignes[cles[0]!]!.init!, cles, tranche: !rangs.includes(null) && new Set(rangs).size === rangs.length };
  });
}

/**
 * Who plays after `de`. It is looked for among ALL who are there, so that the turn finds its way when the one who plays has
 * just fallen. `boucle`: the end of the order was passed, a round begins. `sans`: leaves the fight, and gives up its turn.
 */
export function quiSuit(l: Lu, etat: EtatSol, de: string | null, sans?: string): { a: string; boucle: boolean } | null {
  const tous = tousDansLOrdre(l, etat);
  const i = de === null ? -1 : tous.indexOf(de);
  for (let k = 1; k <= tous.length; k += 1) {
    const a = tous[(i + k) % tous.length]!;
    if (a !== sans && peutJouer(l, etat, a)) return { a, boucle: i + k >= tous.length };
  }
  return null;
}

const etatsSur = (etat: EtatSol, cle: string, etatDit: string): [string, EtatSol['etats'][string]][] =>
  Object.entries(etat.etats).filter(([, e]) => e.sur === cle && e.etat === etatDit);
const sonne = (etat: EtatSol, cle: string, m: string): boolean => etatsSur(etat, cle, 'sonne').some(([, e]) => e.membre === null || e.membre === m);

// The three rules the owner may still change (model § 15.3) and the two the players see most are functions with a name.

/** The losses that call for a morale test: 2 when half are down, 1 at the first one. One who fled is no loss, one alone never tests. */
export function seuilDeMoral(e: EtatPnj): 0 | 1 | 2 {
  const tous = membresDe(e);
  const pertes = tous.filter((m) => e.membres[m]!.pv === 0).length;
  if (tous.length < 2 || pertes === 0 || debout(e).length === 0 || profilEnJeu(e).moral === null) return 0;
  return 2 * pertes >= tous.length ? 2 : 1;
}
/** What an explosive does to one target: heavy armour takes its share, and half is rounded down. */
export function degatsExplosive(degats: number, ca: number): { tout: number; moitie: number } {
  const tout = Math.max(0, degats - Math.max(0, ca - 14));
  return { tout, moitie: Math.floor(tout / 2) };
}
/** Whether a shot thrown again hits: a natural 20 always, a natural 1 never. */
export const relanceTouche = (de: number, total: number, ca: number): boolean => de === 20 || (de > 1 && total >= ca);
/** The least a shot can do: one per die, and its bonus. */
export function degatsMinimum(formule: string): number {
  const a = analyserDes(formule);
  return a ? Math.max(0, a.n + a.bonus) : 0;
}

/**
 * The mark of the catalogue that says an ability answers a blow: `donnees.defense` of a technique or of a class,
 * `donnees.effets_calc.defense` of a talent. `relance_defensive: true`, at the same places, is the older way to write a reroll
 * that costs one Effort of the scene. A mark that does not read is no mark: the ability is not offered, nothing breaks.
 */
export const schemaDefense = z.strictObject({
  effet: z.enum(EFFETS_DEFENSE),
  /** Absent: it costs no Effort. */
  cout: z.strictObject({ effort: z.int().min(1).max(9), duree: z.enum(['scene', 'jour']) }).optional(),
  /** Absent: as often as its cost is paid, once per blow. */
  frequence: z.literal('scene').optional(),
  /** The counter of `frequence`, when two abilities share one use: `rate-touche` is the one of the class code `rate_touche`. Absent: its own. */
  usage: cleUsage.optional(),
  /** What `absorbe` takes off: a number, or dice. */
  absorbe: z.union([z.int().min(1).max(99), z.string().regex(MOTIF_FORMULE)]).optional(),
  /** Its name, when it is not the one of its entry: an ability of a class. */
  nom: z.string().trim().min(1).max(200).optional(),
  /** The level of the talent that gives it. */
  niveau_min: z.int().min(1).max(9).optional(),
}).refine((d) => (d.effet === 'absorbe') === (d.absorbe !== undefined), { message: 'absorbe goes with the effect absorbe, and only with it' })
  .refine((d) => d.usage === undefined || d.frequence !== undefined, { message: 'usage needs frequence' });

/** Something a character may answer a blow with. */
export interface Defense { cle: string; nom: string; effet: (typeof EFFETS_DEFENSE)[number]; cout: CoutDefense; absorbe: number | string | null }
/** All a character may answer a blow with, used up or not. No power is written in the code: the catalogue says which ones they are. */
export function defensesDe(etat: EtatPj, ctx: ContextePj): Defense[] {
  const { natures } = ctx.personnages.catalogue;
  const fiche = ficheDeSeance(etat, ctx);
  const lire = (nature: 'techniques' | 'talents' | 'classes', x: { id: string; nom: string; niveau?: number }): Defense[] => {
    const donnees = (natures[nature] ?? []).find((e) => e.cle === x.id)?.donnees as Record<string, unknown> | undefined;
    const marque = nature === 'talents' ? donnees?.effets_calc as Record<string, unknown> | undefined : donnees;
    if (marque?.defense === undefined) return marque?.relance_defensive === true ? [{ cle: x.id, nom: x.nom, effet: 'relance', cout: COUT_RELANCE, absorbe: null }] : [];
    const r = schemaDefense.safeParse(marque.defense);
    if (!r.success || (nature === 'talents' && (x.niveau ?? 1) < (r.data.niveau_min ?? 1))) return [];
    const d = r.data;
    return [{
      cle: x.id, nom: d.nom ?? x.nom, effet: d.effet, absorbe: d.absorbe ?? null,
      cout: { ...(d.cout ? { effort: { n: d.cout.effort, duree: d.cout.duree } } : {}), ...(d.frequence ? { usage: d.usage ?? x.id.replaceAll('_', '-') } : {}) },
    }];
  };
  const classes = [fiche.classe, ...(fiche.partielles ?? [])] as ({ cle: string; nom: string } | null)[];
  return [
    ...((fiche.techniques ?? []) as { id: string; nom: string }[]).flatMap((x) => lire('techniques', x)),
    ...((fiche.talents ?? []) as { id: string; nom: string; niveau: number }[]).flatMap((x) => lire('talents', x)),
    ...classes.flatMap((x) => (x ? lire('classes', { id: x.cle, nom: x.nom }) : [])),
  ];
}
const sceneDe = (l: Lu): string | null => filDe(l)?.scene ?? null;
/** Whether the one use of the scene is spent. */
export const defenseUtilisee = (e: EtatPj, d: Pick<Defense, 'cout'>, scene: string | null): boolean => d.cout.usage !== undefined && e.usages[d.cout.usage]?.scene === scene;
/** Why a cost cannot be paid. */
function impayable(l: Lu, e: EtatPj, c: CoutDefense): ReturnType<typeof refus> | null {
  if (c.effort && effortLibre(e) < c.effort.n) return refus('effort_insuffisant', c.effort.n === 1 ? 'Il ne reste plus d\'Effort.' : 'Il ne reste pas assez d\'Effort.', 'reaction');
  return defenseUtilisee(e, { cout: c }, sceneDe(l)) ? refus('capacite_utilisee', 'Cette capacité a déjà servi dans cette scène.', 'reaction') : null;
}
/** What a character may answer a shot with: it was applied to them, nothing answered it yet, and the cost can be paid. A reroll needs a shot the app can roll. */
export function reactionsPour(l: Lecture<ContexteSol>, t: Tir): Defense[] {
  const e = t.regle?.res === 'applique' && t.regle.reaction === null && t.regle.sur !== null ? pjDe(l, t.regle.sur) : undefined;
  return !e ? [] : defensesDe(e, l.systeme).filter((d) => (d.effet !== 'relance' || (t.bonus !== null && t.formule !== null)) && impayable(l, e, d.cout) === null);
}
/**
 * What is left to do once a character answered a shot: the same settlement, with the answer in it, IN PLACE OF the first.
 * The page adds `remplace`: the last entry `swn/sol:regler` whose `cles` hold `reglement`. A command never names an entry by a
 * drawn name, so this one cannot be a proposal.
 */
export function reglementApresReaction(etat: EtatSol, nom: string): { reglement: string; donnees: Record<string, unknown> } | null {
  const r = etat.tirs[nom]?.regle;
  if (!r?.reaction || r.reaction.pouvoir === null || r.sur === null) return null;
  return { reglement: r.cle, donnees: { tir: nom, sur: { qui: r.sur }, reaction: r.reaction } };
}

type GenreGrenade = 'explosive' | 'paralysante' | 'fumigene';
/** What an object thrown does: the catalogue says so (`grenade`), and a weapon that needs no roll to hit is an explosive. */
function grenadeDe(id: string | null, ctx: ContexteSol): { genre: GenreGrenade; formule: string | null; competence: string | null; attribut: string } | null {
  const d = (ctx.personnages.catalogue.natures.equipement ?? []).find((o) => o.cle === id)?.donnees as Record<string, unknown> | undefined;
  const dite = (['explosive', 'paralysante', 'fumigene'] as const).find((g) => g === d?.grenade);
  const formule = typeof d?.degats === 'string' && analyserDes(d.degats) ? formuleDe(d.degats, 1, 0) : null;
  const genre = dite ?? (d?.sans_jet === true && formule !== null ? 'explosive' : null);
  if (!d || genre === null || (genre === 'explosive' && formule === null)) return null;
  return { genre, formule: genre === 'explosive' ? formule : null, competence: typeof d.competence === 'string' ? d.competence : null, attribut: typeof d.attribut === 'string' ? d.attribut.split('/')[0]! : 'DEX' };
}

// ───────────────────────────────────────────────────────────── what the table sees

const cleEpisodeDe = (espace: string): string => espace.slice(PREFIXE_EPISODE.length);
/** The name the table knows someone by: the `pid` of a portrait, the alias of a shape, nothing for one who is hidden. */
function nomTable(l: Lu, etat: EtatSol, episode: string, cle: string): string | null {
  const vue = etat.lignes[cle]?.vue ?? 'cache';
  if (vue === 'cache') return null;
  return vue === 'portrait' ? l.participant(cle)?.pid ?? null : filDe(l)?.episodes[episode]?.alias[cle] ?? null;
}

/**
 * What the players' screen shows of the fight: the round, the order, whose turn it is. No figure of anyone: neither hit points,
 * nor AC, nor a roll, nor morale. Someone hidden is not in the list, and their turn has no place in it (`tour: null`).
 */
export const schemaVueSol = z.strictObject({
  phase: z.enum(['preparation', 'cours']),
  round: z.int().min(0),
  /** The rank in `liste` of the one who plays, from 0; `null` before the start and when the table must not know. */
  tour: z.int().min(0).nullable(),
  liste: z.array(z.strictObject({
    /** The `pid` of a portrait, the alias of a shape. */
    qui: schemaPid,
    a_nous: z.literal(true).optional(),
    /** A character lying down: everyone sees it. */
    a_terre: z.literal(true).optional(),
  })),
});
export type VueSol = z.infer<typeof schemaVueSol>;

function vueSol(etat: EtatSol, l: Lecture<ContexteSol>): VueSol {
  const { phase, round } = etat;
  if (phase === 'preparation') return { phase, round, tour: null, liste: [] };
  // The state does not say its own key; the reading gives back the very object it handed.
  const espace = l.espaces(PREFIXE_EPISODE).find((e) => l.etat(e) === etat);
  const vus = ordreDe(l, etat).flatMap((cle) => {
    const qui = espace === undefined ? null : nomTable(l, etat, cleEpisodeDe(espace), cle);
    return qui === null ? [] : [{ cle, qui }];
  });
  const tour = vus.findIndex((x) => x.cle === etat.courant);
  return {
    phase, round, tour: tour < 0 ? null : tour,
    liste: vus.map(({ cle, qui }) => ({ qui, ...(estPj(l, cle) ? { a_nous: true as const } : {}), ...(pjDe(l, cle)?.jeu.pv_actuels === 0 ? { a_terre: true as const } : {}) })),
  };
}

/** What a player sees in addition, for the characters they hold: what is waited of them. Never a figure of an opponent. */
export interface VueJoueurSol {
  a_jouer: string[];
  tirs: { tir: string; qui: string; nom: string | null; toucher: boolean; degats: boolean }[];
  reactions: { tir: string; reglement: string; qui: string; reaction: string; nom: string; effet: Defense['effet'] }[];
  sauvegardes: { attente: string; qui: string; sauvegarde: Sauvegarde }[];
}
function vuePourSol(etat: EtatSol, l: Lecture<ContexteSol>, tenus: readonly string[]): VueJoueurSol {
  const siens = tenus.filter((c) => estPj(l, c) && etat.lignes[c]?.present);
  const pid = (cle: string): string => l.participant(cle)!.pid;
  return {
    a_jouer: siens.filter((c) => c === etat.courant).map(pid),
    tirs: Object.entries(etat.tirs).filter(([, t]) => siens.includes(t.de) && t.regle === null && (t.toucher === null || t.degats === null))
      .map(([nom, t]) => ({ tir: nom, qui: pid(t.de), nom: t.nom, toucher: t.toucher === null, degats: t.degats === null })),
    reactions: Object.entries(etat.tirs).filter(([, t]) => t.regle?.sur && siens.includes(t.regle.sur))
      .flatMap(([nom, t]) => reactionsPour(l, t).map((r) => ({ tir: nom, reglement: t.regle!.cle, qui: pid(t.regle!.sur!), reaction: r.cle, nom: r.nom, effet: r.effet }))),
    sauvegardes: Object.entries(etat.attentes).flatMap(([nom, a]) => (a.genre === 'invocation' || a.sauvegarde === null ? []
      : a.cibles.filter((c) => siens.includes(c.qui) && c.jet === null).map((c) => ({ attente: nom, qui: pid(c.qui), sauvegarde: a.sauvegarde! })))),
  };
}

// ───────────────────────────────────────────────────────────── the commands

const vise = z.strictObject({ qui: refParticipant(), membre: membre.optional() });
const total = z.int().min(-99).max(999);
const montant = z.int().min(0).max(999);
/** A figure said at the table, or left to the app. */
const ditOuLance = <T extends z.ZodType>(dit: T) => z.union([dit, z.literal('lancer')]);
const unSeul = (...champs: string[]) => (d: Record<string, unknown>): boolean => champs.filter((c) => d[c] !== undefined).length === 1;

const part = <M extends string, S extends z.ZodRawShape>(modele: M, donnees: S) => z.strictObject({ modele: z.literal(modele), donnees: z.strictObject(donnees) });
const vu = schemaPid.nullable();
const partTouche = part('swn.sol.touche', { de: vu, sur: schemaPid, a_terre: z.literal(true).optional() });
const partTir = part('swn.sol.tir', { de: schemaPid, jets: z.array(schemaJetPublic) });
/** What the one who holds the target reads: the only place where an amount leaves. */
const partSoi = z.strictObject({ modele: z.literal('swn.sol.touche_soi'), donnees: z.strictObject({ de: vu, sur: schemaPid, perdu: z.int().min(0), reste: z.int().min(0) }) });

const ATTAQUES = ['swn/sol:attaquer', 'swn/sol:tir_joueur'];
const ATTENTES = ['swn/sol:grenade_lancer', 'swn/sol:action_pnj'];
const suitTir = { champ: 'tir', sortes: ATTAQUES };
const suitAttente = { champ: 'attente', sortes: ATTENTES };
const suitReglement = { champ: 'reglement', sortes: ['swn/sol:regler'] };

/** The commands of a fight (§ 5.3). `grenade_cibles` and `detacher` are not in the table of the model: see their decisions. */
export const commandesSol = {
  composer: {
    forme: 1, schema: z.strictObject({ ajouter: z.array(schemaLigneRencontre).min(1).max(8).optional(), retirer: z.array(refParticipant()).min(1).max(20).optional() })
      .refine((d) => d.ajouter !== undefined || d.retirer !== undefined, { message: 'nothing to do' }),
  },
  effectif: { forme: 1, schema: z.strictObject({ ligne: refParticipant(), delta: z.int().min(-MEMBRES_MAX).max(MEMBRES_MAX).refine((n) => n !== 0, { message: 'not zero' }) }) },
  detacher: { forme: 1, schema: z.strictObject({ de: refParticipant(), membre }) },
  presence: { forme: 1, schema: z.strictObject({ qui: refParticipant(), present: z.boolean() }) },
  vue: { forme: 1, schema: z.strictObject({ qui: refParticipant(), vue: z.enum(VUES_PARTICIPANT) }) },
  initiative: {
    forme: 1, joueur: true,
    schema: z.strictObject({ qui: refParticipant(), de: z.int().min(1).max(8).optional(), lancer: z.literal(true).optional(), plus: z.literal([-1, 1]).optional() })
      .refine(unSeul('de', 'lancer', 'plus'), { message: 'exactly one of de, lancer, plus' }),
    public: { table: part('swn.sol.initiative', { qui: schemaPid, total: z.int(), jets: z.array(schemaJetPublic) }) },
  },
  departager: {
    forme: 1, schema: z.strictObject({ init: z.int().min(1), ordre: z.array(refParticipant()).min(2).max(40).optional(), relancer: z.literal(true).optional() })
      .refine(unSeul('ordre', 'relancer'), { message: 'exactly one of ordre, relancer' }),
  },
  debuter: { forme: 1, schema: z.strictObject({}), public: { table: part('swn.sol.debut', { round: z.int() }) } },
  suivant: { forme: 1, schema: z.strictObject({ depuis_pas: z.int().min(0) }) },
  donner_la_main: { forme: 1, schema: z.strictObject({ a: refParticipant() }) },
  attaquer: { forme: 1, schema: z.strictObject({ de: refParticipant(), membres: z.array(membre).min(1).max(MEMBRES_MAX).optional(), arme: z.string().min(1).max(64) }) },
  tir_joueur: {
    forme: 1, joueur: true,
    schema: z.strictObject({ arme: z.string().min(1).max(200).optional(), toucher: ditOuLance(total).optional(), degats: ditOuLance(montant).optional() }),
    public: { table: partTir },
  },
  tir_completer: {
    forme: 1, joueur: true, suit: suitTir,
    schema: z.strictObject({ tir: nomTire, toucher: ditOuLance(total).optional(), degats: ditOuLance(montant).optional() })
      .refine((d) => d.toucher !== undefined || d.degats !== undefined, { message: 'nothing to complete' }),
    public: { table: partTir },
  },
  regler: {
    forme: 1, suit: suitTir,
    schema: z.strictObject({
      tir: nomTire, sur: vise.optional(), rate: z.literal(true).optional(),
      /** The amount the GM says: it is taken as it is, whatever was rolled. */
      degats: montant.optional(),
      /** The answer of the target, copied from the settlement this one takes the place of. */
      reaction: reactionJouee.optional(),
    }).refine(unSeul('sur', 'rate'), { message: 'exactly one of sur, rate' })
      .refine((d) => d.sur !== undefined || (d.degats === undefined && d.reaction === undefined), { message: 'a miss has no amount' }),
    public: { table: z.union([partTouche, part('swn.sol.rate', { de: schemaPid })]), soi: partSoi },
  },
  reaction: {
    forme: 1, joueur: true, suit: suitReglement,
    schema: z.strictObject({ tir: nomTire, reglement: nomTire, reaction: z.string().min(1).max(64) }),
    public: { table: part('swn.sol.reaction', { qui: schemaPid, evite: z.boolean(), absorbe: z.literal(true).optional() }) },
  },
  sans_reaction: { forme: 1, joueur: true, suit: suitReglement, schema: z.strictObject({ tir: nomTire, reglement: nomTire }) },
  test: { forme: 1, schema: z.strictObject({ qui: refParticipant(), membre: membre.optional(), genre: z.enum(['moral', 'competence', ...SAUVEGARDES]), total: total.optional() }) },
  declencher: { forme: 1, schema: z.strictObject({ qui: refParticipant(), declencheur: z.string().min(1).max(64) }) },
  action_pnj: { forme: 1, schema: z.strictObject({ de: refParticipant(), membre: membre.optional(), action: z.string().min(1).max(64), sur: z.array(vise).max(20).optional() }) },
  invoquer: { forme: 1, schema: z.strictObject({ de: refParticipant(), ligne: schemaLigneRencontre, attente: nomTire.optional() }), suit: suitAttente },
  etat_poser: {
    forme: 1, schema: z.strictObject({
      sur: refParticipant(), membre: membre.optional(), etat: cleEtat, nom: z.string().trim().min(1).max(80).optional(), dit: z.string().max(300).optional(),
      fin: fin.optional(), de: refParticipant().optional(),
    }),
  },
  etat_retirer: { forme: 1, schema: z.strictObject({ etat: nomTire }) },
  grenade_lancer: { forme: 1, joueur: true, schema: z.strictObject({ ligne: z.string().min(1).max(20), total: ditOuLance(total).optional() }), public: { table: part('swn.sol.grenade', { de: schemaPid, nom: z.string(), jets: z.array(schemaJetPublic) }) } },
  grenade_cibles: {
    forme: 1, suit: suitAttente,
    schema: z.strictObject({ attente: nomTire, a_cote: z.boolean().optional(), degats: montant.optional(), cibles: z.array(vise).max(20).optional() })
      .refine((d) => Object.keys(d).length > 1, { message: 'nothing to do' }),
  },
  grenade: {
    forme: 1, suit: suitAttente,
    schema: z.strictObject({
      attente: nomTire, degats: montant.optional(), a_cote: aCote.nullable().optional(),
      cibles: z.array(z.strictObject({ qui: refParticipant(), membre: membre.optional(), choix: z.enum(['tout', 'moitie', 'rien', 'sonne']), total: total.optional() })).max(32),
    }),
    public: { table: part('swn.sol.zone', { de: vu, touches: z.array(schemaPid) }), soi: partSoi },
  },
  nuage: { forme: 1, schema: z.strictObject({ nuage: nomTire, delta: z.int().min(-99).max(99).refine((n) => n !== 0, { message: 'not zero' }) }) },
} as const satisfies Record<string, DefCommande>;

type Nom = keyof typeof commandesSol;
type Donnees<K extends Nom> = z.infer<(typeof commandesSol)[K]['schema']>;

// ───────────────────────────────────────────────────────────── the decisions

const refus = (code: string, raison: string, champ?: string): { refus: { code: string; raison: string; champ?: string } } =>
  ({ refus: { code, raison, ...(champ === undefined ? {} : { champ }) } });
const valeur = (espace: string, chemin: string, apres?: unknown): Ecart => ({ espace, chemin, g: 'valeur', ...(apres === undefined ? {} : { apres }) });
const nombre = (espace: string, chemin: string, delta: number, bornes?: Extract<Ecart, { g: 'nombre' }>['bornes']): Ecart => ({ espace, chemin, g: 'nombre', delta, ...(bornes ? { bornes } : {}) });

/** A formula whose dice are multiplied and to which a bonus is added, as the journal writes it. */
function formuleDe(formule: Formule, fois: number, bonus: number): string | null {
  const a = analyserDes(typeof formule === 'string' ? formule : formule.des);
  if (!a) return null;
  const b = a.bonus + bonus;
  const f = `${Math.min(99, a.n * Math.max(1, fois))}d${a.faces}${b === 0 ? '' : b > 0 ? `+${b}` : b}`;
  return MOTIF_FORMULE.test(f) ? f : null;
}

/** What a roll says besides its dice. */
type Plus = Partial<Pick<Jet, 'sujet' | 'famille' | 'seuil' | 'sys' | 'formule' | 'bonus'>>;

/** One decision being made: what is read, who acts, and the dice. */
class Coupe {
  readonly etat: EtatSol;
  readonly espace: string;
  readonly episode: string;
  readonly source: Jet['source'];
  constructor(readonly l: Lecture<ContexteSol>, readonly c: Commande, readonly hasard: Hasard) {
    this.espace = c.espace!;
    this.episode = cleEpisodeDe(this.espace);
    this.etat = l.etat<EtatSol>(this.espace)!;
    this.source = c.acteur.porte === 'app' ? 'app' : 'serveur';
  }
  /** One entry of this command. */
  entree(modele: string, donnees: Record<string, unknown>, d: Partial<EntreeDecidee> = {}): EntreeDecidee {
    const { c } = this;
    return {
      sorte: c.sorte, forme: c.forme, regles: sol.regles, donnees: c.donnees, ecarts: [], annulable: 'toujours', dit: { modele: `swn.sol.${modele}`, donnees },
      ...(c.remplace === undefined ? {} : { remplace: c.remplace }), ...(c.cause === undefined ? {} : { cause: c.cause }), ...d,
    };
  }
  une(modele: string, donnees: Record<string, unknown>, d: Partial<EntreeDecidee> = {}): Decision { return { entrees: [this.entree(modele, donnees, d)] }; }
  /** A command that follows, decided on what this one leaves. */
  suite(sorte: string, donnees: Record<string, unknown>, dansLEpisode = true): Commande {
    return { sorte, forme: 1, donnees, acteur: this.c.acteur, ou: this.c.ou, ...(dansLEpisode ? { espace: this.espace } : {}) };
  }
  pose(chemin: string, apres?: unknown): Ecart { return valeur(this.espace, chemin, apres); }
  des(n: number, faces: number): De[] { return lancer(n, faces, () => this.hasard.reel()).map((v) => ({ faces, valeur: v, garde: true })); }
  /** Rolls a formula. `double`: the dice count twice, never the bonus. The total is never negative. */
  jet(cle: string, formule: string, plus: Plus = {}, double = false): Jet & { total: number } {
    const a = analyserDes(formule)!;
    const des = this.des(a.n, a.faces);
    const somme = des.reduce((s, d) => s + d.valeur, 0);
    return { cle, formule, des, bonus: a.bonus, total: Math.max(0, (double ? 2 : 1) * somme + a.bonus), source: this.source, ...plus, ...(double ? { sys: { double: true } } : {}) };
  }
  jetDit(cle: string, dit: number, plus: Plus = {}): Jet & { total: number } { return { cle, des: null, total: dit, source: 'table', ...plus }; }
  /** 1d20 and a bonus: here a total may be under zero. */
  d20(cle: string, bonus: number, plus: Plus = {}): { jet: Jet & { total: number }; de: number } {
    const des = this.des(1, 20);
    const de = des[0]!.valeur;
    return { de, jet: { cle, formule: formuleDe('1d20', 1, bonus)!, des, bonus, total: de + bonus, source: this.source, ...plus } };
  }
  nomme(cle: string): string | null { return nomTable(this.l, this.etat, this.episode, cle); }
  /** The rolls of a character, for the table. Never called for an opponent. */
  publics(cle: string, jets: readonly Jet[]): JetPublic[] {
    const sujet = this.nomme(cle);
    return jets.map((j) => ({ ...(j.famille === undefined ? {} : { famille: j.famille }), des: j.des ?? null, total: j.total ?? null, source: j.source, sujet }));
  }
  get moment(): MomentPnj { const { scene } = this.c.ou; return { round: this.etat.round, episode: this.episode, ...(scene === undefined ? {} : { scene }) }; }
  fiche(cle: string): Fiche | null { const e = pjDe(this.l, cle); return e ? ficheDeSeance(e, this.l.systeme) : null; }
  /** The AC of now, of anyone. */
  ca(cle: string): number {
    const e = pnjEnCombat(this.l, cle);
    return e ? profilEnJeu(e).ca : Number(this.fiche(cle)?.ca) || 0;
  }
  /** The next order of entry. */
  get saisie(): number { return Math.max(0, ...Object.values(this.etat.lignes).map((x) => x.saisie)) + 1; }
  /** The alias of someone who enters after the start: the thread lets an episode lay it. */
  alias(cle: string): Ecart[] {
    return filDe(this.l)?.episodes[this.episode]?.alias[cle] === undefined ? [valeur('fil', `/episodes/${this.episode}/alias/${cle}`, this.hasard.cle())] : [];
  }
}

const NON = {
  hors: () => refus('hors_du_combat', 'Ce participant n\'est pas dans ce combat.'),
  pasUnPnj: (champ: string) => refus('pas_un_pnj', 'C\'est un personnage : ses jets se font depuis sa fiche.', champ),
  personne: () => refus('personne_debout', 'Il n\'y a plus personne debout dans ce groupe.'),
  tir: () => refus('tir_inconnu', 'Ce tir n\'est plus là.', 'tir'),
  attente: () => refus('attente_inconnue', 'Rien n\'attend sous ce nom.', 'attente'),
};

const nouvelleLigne = (saisie: number, vue: VueParticipant, plus: Partial<Ligne> = {}): Ligne => ({ init: null, de: null, rang: null, present: true, vue, saisie, ...plus });

// ---- who enters

/** The named NPC of this profile who is already in the session, whatever brought them. */
const nommeEnSeance = (fil: EtatFil, profil: string): string | undefined =>
  Object.entries(fil.participants).find(([, p]) => p.genre === MODULE_PNJ && p.portee === 'seance' && !p.retire && p.source?.cle === profil)?.[0];
const segment = (cle: string): string => cle.replaceAll('_', '-').replace(/^-+/, '');

/**
 * The names of the lines about to enter: the one a line gives, otherwise the one of its profile, with a letter when another
 * squad has it, in this batch or in the session (§ 6.5): the table and the journal never mix two squads up.
 */
function nomsDesLignes(l: Lecture<ContexteSol>, lignes: readonly LigneRencontre[]): string[] {
  const pris = new Set(Object.values(filDe(l)!.participants).filter((p) => !p.retire).map((p) => p.nom));
  return lignes.map((x) => {
    const profil = (x.pnj ?? x.profil)!;
    const base = x.nom ?? l.systeme.profils?.[profil]?.nom ?? x.cle;
    const jumelle = lignes.filter((y) => y.nom === undefined && y.profil === profil).length > 1;
    const nom = x.nom !== undefined || x.pnj !== undefined || (!jumelle && !pris.has(base)) ? base
      : [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c) => `${base} ${c}`).find((n) => !pris.has(n) && (n !== `${base} A` || !pris.has(base))) ?? base;
    pris.add(nom);
    return nom;
  });
}

/** Who a prepared line brings in: someone of the session, or a participant to be born. */
type Entrant = { cle: string; ne: ParticipantNe | null };
/**
 * Resolves a line. A squad is `<episode>.<line>`; the same line entering a second time finds the squad it was when it is no
 * longer in the fight (a fight put back to its start), and takes another key when it still is.
 */
function entrant(l: Lecture<ContexteSol>, etat: EtatSol, episode: string, x: LigneRencontre, nom: string): Entrant | { refus: { code: string; raison: string; champ?: string } } {
  const fil = filDe(l)!;
  const profil = (x.pnj ?? x.profil)!;
  let cle = x.pnj === undefined ? `${episode}.${x.cle}` : nommeEnSeance(fil, profil) ?? `pnj.${segment(profil)}`;
  const la = (k: string) => (Object.hasOwn(fil.participants, k) ? fil.participants[k] : undefined);
  const revient = (k: string): boolean => la(k)?.source?.cle === profil && la(k)!.retire === false && !etat.lignes[k]?.present;
  if (x.pnj !== undefined && la(cle)) return etat.lignes[cle]?.present ? refus('deja_la', `${la(cle)!.nom} est déjà dans ce combat.`, 'ajouter') : { cle, ne: null };
  const base = cle;
  for (let n = 2; la(cle) && !revient(cle); n += 1) cle = `${base}-${n}`;
  if (la(cle)) return { cle, ne: null };
  if (cle.length > CLE_PARTICIPANT_MAX) return refus('cle_trop_longue', `« ${cle} » est trop long pour une clé de participant.`, 'ajouter');
  if (!l.systeme.profils || !Object.hasOwn(l.systeme.profils, profil)) return refus('profil_inconnu', `Le profil « ${profil} » n'est pas dans cette séance.`, 'ajouter');
  return { cle, ne: {
    cle, module: MODULE_PNJ, genre: MODULE_PNJ, nom, portee: x.pnj === undefined ? 'episode' : 'seance', source: { outil: 'swn/seance', cle: profil, id: null },
    amorce: { profil, camp: x.camp, nom, ...(x.nombre === undefined ? {} : { nombre: x.nombre }), ...(x.ajustements === undefined ? {} : { ajustements: x.ajustements }) },
  } };
}
/** What a line sets on someone who was already there: their side, and what this encounter adjusts. */
function reglagesDeLigne(l: Lu, cle: string, x: LigneRencontre): Ecart[] {
  const e = l.etat<EtatPnj>(entite(cle));
  if (!e) return [];
  return [...(e.camp === x.camp ? [] : [valeur(entite(cle), '/camp', x.camp)]), ...(x.ajustements ? ecartsReglages(e, cle, x.ajustements) : [])];
}
const plusDeLigne = (x: LigneRencontre): Partial<Ligne> => ({ ...(x.arme === undefined ? {} : { arme: x.arme }), ...(x.portrait === undefined ? {} : { portrait: x.portrait }) });

/**
 * The birth of a fight: the characters of the session, then the lines of the element. Nobody has rolled. An improvised one has
 * the characters and nobody in front: the GM composes.
 */
function naitre(l: Lecture<ContexteSol>, element: ElementLu | null): Naissance<EtatSol> {
  const fil = filDe(l)!;
  const pjs = Object.entries(fil.participants).filter(([, p]) => p.genre === CLE_PJ && !p.retire && p.sorti === null).map(([cle]) => cle);
  const lignes: Record<string, Ligne> = Object.fromEntries(pjs.map((cle, i) => [cle, nouvelleLigne(i + 1, 'portrait')]));
  const etat: EtatSol = { ...VIDE, lignes };
  if (!element) return { etat, titre: null, participants: [], deja: pjs };
  const d = schemaRencontre.parse(element.donnees);
  // The key a fight played anew takes (§ 5.2): `<key>.2`. Its squads are new ones.
  let episode = element.cle;
  for (let n = 2; l.espaces(PREFIXE_EPISODE).includes(`${PREFIXE_EPISODE}${episode}`); n += 1) episode = `${element.cle}.${n}`;
  const participants: ParticipantNe[] = [];
  const deja = [...pjs];
  const ecarts: Ecart[] = [];
  const renforts: EtatSol['renforts'] = {};
  for (const x of d.lignes) if (x.entre_au_round !== undefined) renforts[x.cle] = x;
  const presentes = d.lignes.filter((x) => x.entre_au_round === undefined);
  const noms = nomsDesLignes(l, presentes);
  for (const [i, x] of presentes.entries()) {
    const r = entrant(l, etat, episode, x, noms[i]!);
    // A line that brings nobody (a profile gone from the catalogue) leaves the others: the preparation says it, an evening goes on.
    if ('refus' in r) continue;
    if (r.ne) participants.push(r.ne); else { deja.push(r.cle); ecarts.push(...reglagesDeLigne(l, r.cle, x)); }
    lignes[r.cle] = nouvelleLigne(Object.keys(lignes).length + 1, x.vue, plusDeLigne(x));
  }
  return { etat: { ...etat, renforts }, titre: d.titre, participants, deja, ...(ecarts.length > 0 ? { ecarts } : {}) };
}

// ---- the turn

/** What a turn that passes does, besides naming who plays. */
interface Passage { ecarts: Ecart[]; jets: Jet[]; dit: Record<string, unknown> }

/** Whether a state ends as the turn passes from one to the other, `round` being the round that begins or goes on. */
function finit(e: EtatSol['etats'][string], p: { sortant: string | null; a: string; pas: number; round: number; boucle: boolean }): boolean {
  const { quand, round } = e.fin ?? {};
  // A character at 0 keeps the state as long as they are: the app counts the rounds left, and never says somebody is dead.
  if (e.etat === 'a_terre' || (quand === undefined && round === undefined)) return false;
  if (quand === undefined) return p.boucle && p.round >= round!;
  if (quand === 'debut_tour_cible') return e.sur === p.a && (round === undefined || p.round >= round);
  const sien = quand === 'fin_tour_cible' ? e.sur : quand === 'fin_tour_source' ? e.de : null;
  return sien !== null && sien === p.sortant && e.pas < p.pas && (round === undefined || (p.boucle ? p.round - 1 : p.round) >= round);
}

/** The threshold a group has reached and that nobody was reminded of: each one is proposed ONCE, at the first loss and at half. */
const moralNeuf = (etat: EtatSol, cle: string, e: EtatPnj): 0 | 1 | 2 => { const seuil = seuilDeMoral(e); return seuil > (etat.moral[cle]?.seuil ?? 0) ? seuil : 0; };
/** Losses a hand wrote on the sheet of a group, noted so that their reminder has a round to run out from. */
function moralNote(j: Coupe, cle: string, round: number): Ecart[] {
  const e = pnjEnCombat(j.l, cle);
  const seuil = e ? moralNeuf(j.etat, cle, e) : 0;
  return seuil > 0 ? [j.pose(`/moral/${cle}`, { seuil, perte_round: round, teste: false })] : [];
}

/**
 * The turn passes to `a` (§ 5.3): the states that end, the round, the smoke, what comes back to the one who plays. One entry holds
 * it all: undoing « next turn » gives everything back at once.
 */
function passer(j: Coupe, a: string, boucle: boolean): Passage {
  const { etat, l } = j;
  const round = etat.round + (boucle ? 1 : 0);
  const p = { sortant: etat.courant, a, pas: etat.pas, round, boucle };
  const ecarts: Ecart[] = [...(boucle ? [j.pose('/round', round)] : []), j.pose('/courant', a), j.pose('/pas', etat.pas + 1)];
  const finis = Object.entries(etat.etats).filter(([, e]) => finit(e, p));
  ecarts.push(...finis.map(([nom]) => j.pose(`/etats/${nom}`)));
  // Smoke loses a round each time the turn comes back to who threw it; at each new round once they are gone.
  const dissipes: string[] = [];
  for (const [nom, n] of Object.entries(etat.nuages)) {
    if (!(peutJouer(l, etat, n.de) ? n.de === a : boucle)) continue;
    if (n.rounds <= 1) { dissipes.push(n.nom); ecarts.push(j.pose(`/nuages/${nom}`)); } else ecarts.push(j.pose(`/nuages/${nom}/rounds`, n.rounds - 1));
  }
  const jets: Jet[] = [];
  const recharges: { nom: string; prete: boolean }[] = [];
  const e = pnjEnCombat(l, a);
  for (const x of e ? profilEnJeu(e).actions : []) {
    if (!('recharge' in x) || !x.recharge || !e!.usages[x.cle]?.recharge) continue;
    const jet = j.jet(`recharge.${x.cle}`, `1d${x.recharge.faces}`, { sujet: a, famille: 'recharge', seuil: x.recharge.seuil });
    jets.push(jet);
    const prete = jet.total >= x.recharge.seuil;
    recharges.push({ nom: x.nom, prete });
    if (prete) { const { recharge: _r, ...reste } = e!.usages[x.cle]!; ecarts.push(valeur(entite(a), `/usages/${x.cle}`, reste)); }
  }
  for (const cle of Object.keys(etat.lignes)) {
    if (boucle) ecarts.push(...recharger(l, cle, 'round'));
    ecarts.push(...moralNote(j, cle, etat.round));
  }
  return { ecarts, jets, dit: { a, ...(boucle ? { round } : {}), ...(finis.length > 0 ? { finis: finis.map(([, x]) => ({ sur: x.sur, nom: x.nom })) } : {}), ...(dissipes.length > 0 ? { dissipes } : {}), ...(recharges.length > 0 ? { recharges } : {}) } };
}
/** What a profile says comes back with a round (to the full) or with a fight (to where it starts). */
function recharger(l: Lu, cle: string, quand: 'round' | 'combat'): Ecart[] {
  const e = estPnj(l, cle) ? l.etat<EtatPnj>(entite(cle)) : undefined;
  return Object.entries(e?.profil.ressources ?? {}).flatMap(([k, p]) => {
    const r = e!.ressources[k];
    if (p.recharge !== quand || !r) return [];
    const engage = r.engage ? r.engage.maintenu + r.engage.scene + r.engage.jour : 0;
    const manque = (quand === 'round' ? r.max - engage : p.depart!) - r.reste;
    return manque > 0 ? [nombre(entite(cle), `/ressources/${k}/reste`, manque, [0, { chemin: `/ressources/${k}/max` }])] : [];
  });
}
/** Someone leaves the fight while it is their turn: the turn goes on, and the round with it when they were the last. */
function sansLui(j: Coupe, cle: string): Passage {
  const suite = quiSuit(j.l, j.etat, cle, cle);
  return suite ? passer(j, suite.a, suite.boucle) : { ecarts: [j.pose('/courant', null)], jets: [], dit: {} };
}

// ---- the blows

/** The states of the entities as the deltas of THIS decision leave them: two blows of one grenade see each other. */
class Encaisse {
  readonly ecarts: Ecart[] = [];
  readonly mesures: Mesure[] = [];
  private readonly simules = new Map<string, unknown>();
  constructor(readonly j: Coupe, private readonly sujet: string) {}
  private lire<T>(cle: string, lu: T | undefined): T | undefined { return (this.simules.get(cle) as T | undefined) ?? lu; }
  private noter(cle: string, etat: unknown, ecarts: Ecart[]): void {
    let doc = etat;
    for (const e of ecarts) { const r = appliquerEcart(doc, e); if ('doc' in r) doc = r.doc; }
    this.simules.set(cle, doc);
    this.ecarts.push(...ecarts);
  }
  /** A blow on someone: `null` when there is nobody to take it. The excess is lost, never carried to the next member. */
  prendre(cle: string, m: string | undefined, degats: number): { perdu: number; membre: string | null; tombe: boolean; absorbe: number } | null {
    const { l } = this.j;
    const pj = this.lire(cle, pjDe(l, cle));
    if (estPj(l, cle)) {
      if (!pj) return null;
      const perdu = Math.min(pj.jeu.pv_actuels, degats);
      if (degats > 0) {
        if (perdu > 0) this.mesures.push({ nom: MESURE_PV_PERDUS, valeur: perdu, sujet: this.sujet, cible: cle, ecart: this.ecarts.length });
        this.noter(cle, pj, [nombre(entite(cle), '/jeu/pv_actuels', -degats, BORNES_PV_PJ)]);
      }
      return { perdu, membre: null, tombe: perdu > 0 && perdu === pj.jeu.pv_actuels, absorbe: 0 };
    }
    const e = this.lire(cle, pnjEnCombat(l, cle));
    const qui = m ?? (e ? debout(e)[0] : undefined);
    if (!e || qui === undefined || (e.membres[qui]?.pv ?? 0) === 0) return null;
    const c = coup(e, cle, degats, { membre: qui, sujet: this.sujet, rang: this.ecarts.length });
    if (!c) return { perdu: 0, membre: qui, tombe: false, absorbe: 0 };
    this.mesures.push(...c.mesures.filter((x) => x.valeur > 0));
    this.noter(cle, e, c.ecarts);
    return { perdu: c.perdu, membre: c.membre, tombe: c.tombe, absorbe: c.absorbe };
  }
  /** What is left of a character after these blows. */
  reste(cle: string): number { return this.lire(cle, pjDe(this.j.l, cle))!.jeu.pv_actuels; }
  /** The morale reminders these blows raise: each new threshold, once. Undone with the blow, since the same entry carries both. */
  moral(): Ecart[] {
    return [...this.simules.keys()].flatMap((cle) => {
      const apres = estPnj(this.j.l, cle) ? this.simules.get(cle) as EtatPnj : undefined;
      const seuil = apres ? moralNeuf(this.j.etat, cle, apres) : 0;
      return seuil > 0 ? [this.j.pose(`/moral/${cle}`, { seuil, perte_round: this.j.etat.round, teste: false })] : [];
    });
  }
}

/** What an answer costs (§ 5.3): the Effort it commits, and the use of the scene, which the character's own module writes under the name of the ability. */
function payer(j: Coupe, cle: string, { cout: c, nom }: { cout: CoutDefense; nom: string }, rang: number): { ecarts: Ecart[]; mesures: Mesure[]; suites: Commande[] } {
  const scene = j.c.ou.scene ?? null;
  const { effort, usage } = c;
  return {
    ecarts: effort ? [
      nombre(entite(cle), `/jeu/effort_engage/${effort.duree}`, effort.n, BORNES_EFFORT),
      ...(effort.duree === 'jour' || pjDe(j.l, cle)!.scene_effort === scene ? [] : [valeur(entite(cle), '/scene_effort', scene)]),
    ] : [],
    mesures: effort ? [{ nom: 'swn.effort_engage', valeur: effort.n, cible: cle, ecart: rang }] : [],
    suites: usage === undefined ? [] : [{ ...j.suite(`${CLE_PJ}:usage`, { capacite: usage, nom, fait: true }, false), espace: entite(cle), acteur: { ...j.c.acteur, pour: cle } }],
  };
}
const suivie = (d: Decision, suites: Commande[]): Decision => ('refus' in d || suites.length === 0 ? d : { ...d, suites });

// ---- the actions of a profile

type Action = ProfilEnJeu['actions'][number];
const ajoutDegats = (p: ProfilEnJeu, a: Action): number => ('avec_bonus' in a && a.avec_bonus ? p.bonus_degats : 0);
const multiple = (f: Formule, n: { membre_debout: number; point_depense: number; cible: number }): number => (typeof f === 'string' ? 1 : n[f.par]);

/** A state an effect lays, with its end counted from now. */
function etatDeLEffet(e: Extract<EffetProfil, { t: 'etat' }>, round: number): EtatAPoser {
  const { rounds, fin: quand } = e.duree ?? {};
  // « One round, to the end of its turn » is the end of its next turn; without a moment, it is so many rounds from this one.
  const jusque = rounds === undefined ? undefined : quand === undefined ? round + rounds : rounds > 1 ? round + rounds - 1 : undefined;
  return {
    etat: e.cle, nom: e.nom, ...(e.dit === undefined ? {} : { dit: e.dit }), ...(e.modificateurs === undefined ? {} : { modificateurs: e.modificateurs }),
    fin: quand === undefined && jusque === undefined ? null : { ...(jusque === undefined ? {} : { round: jusque }), ...(quand === undefined ? {} : { quand }) },
  };
}

/** The targets of an area, member by member: a squad named whole is everyone standing in it. NPCs roll their save at once. */
function viser(j: Coupe, sur: readonly { qui: string; membre?: string | undefined }[], sauvegarde: Sauvegarde | null, deja: readonly CibleZone[] = []): { cibles: CibleZone[]; jets: Jet[] } | ReturnType<typeof refus> {
  const cibles: CibleZone[] = [];
  const jets: Jet[] = [];
  for (const x of sur) {
    if (!j.etat.lignes[x.qui]?.present) return refus('hors_du_combat', 'Une des cibles n\'est pas dans ce combat.', 'cibles');
    const e = pnjEnCombat(j.l, x.qui);
    if (e && x.membre !== undefined && !e.membres[x.membre]) return refus('membre_inconnu', 'Ce membre n\'est pas dans le groupe.', 'cibles');
    const seuil = sauvegarde === null ? null : e ? profilEnJeu(e).sauvegardes[sauvegarde] : Number(j.fiche(x.qui)?.sauvegardes?.[sauvegarde]) || null;
    for (const m of e ? (x.membre === undefined ? debout(e) : [x.membre]) : [null]) {
      if (cibles.some((c) => c.qui === x.qui && c.membre === m)) continue;
      const connue = deja.find((c) => c.qui === x.qui && c.membre === m);
      if (connue || !e || seuil === null) { cibles.push(connue ?? { qui: x.qui, membre: m, jet: null, seuil }); continue; }
      const { jet } = j.d20(`sauvegarde.${cibles.length + 1}`, 0, { sujet: x.qui, famille: 'sauvegarde', seuil, sys: { membre: m } });
      jets.push(jet);
      cibles.push({ qui: x.qui, membre: m, jet: jet.total, seuil });
    }
  }
  return cibles.length > 32 ? refus('trop_de_cibles', 'Trop de cibles à la fois : 32 au plus.', 'cibles') : { cibles, jets };
}

// ---- one command, one function

type Decide = { [K in Nom]: (j: Coupe, d: Donnees<K>) => Decision };

const DECISIONS: Decide = {
  composer: (j, d) => {
    const { etat, l } = j;
    const ecarts: Ecart[] = [];
    const suites: Commande[] = [];
    const entres: string[] = [];
    let saisie = j.saisie;
    let dernier = false;
    let passage: Passage | undefined;
    for (const cle of new Set(d.retirer ?? [])) {
      if (!etat.lignes[cle]) return NON.hors();
      ecarts.push(j.pose(`/lignes/${cle}`));
      if (etat.phase === 'cours' && etat.courant === cle) { dernier = true; passage = sansLui(j, cle); }
    }
    if (passage && (d.retirer?.length ?? 0) > 1) return refus('un_a_la_fois', 'C\'est au tour de l\'un d\'eux : le retirer seul d\'abord.', 'retirer');
    const noms = nomsDesLignes(l, d.ajouter ?? []);
    for (const [i, x] of (d.ajouter ?? []).entries()) {
      if (x.entre_au_round !== undefined && x.entre_au_round > etat.round) { ecarts.push(j.pose(`/renforts/${x.cle}`, x)); continue; }
      const r = entrant(l, etat, j.episode, x, noms[i]!);
      if ('refus' in r) return r;
      if (entres.includes(r.cle)) return refus('deja_la', 'La même ligne est là deux fois.', 'ajouter');
      entres.push(r.cle);
      ecarts.push(j.pose(`/lignes/${r.cle}`, nouvelleLigne(saisie, x.vue, plusDeLigne(x))), ...j.alias(r.cle), ...(r.ne ? [] : reglagesDeLigne(l, r.cle, x)));
      saisie += 1;
      if (etat.renforts[x.cle]) ecarts.push(j.pose(`/renforts/${x.cle}`));
      if (r.ne) {
        const { module: _m, ...ne } = r.ne;
        suites.push(j.suite(`${MODULE_SOCLE}:participant_ajouter`, { ...ne, ...(ne.portee === 'episode' ? { episode: j.episode } : {}) }, false));
      }
      // Someone who enters a fight that runs rolls at once.
      if (etat.phase === 'cours') suites.push(j.suite('swn/sol:initiative', { qui: r.cle, lancer: true }));
    }
    return {
      entrees: [j.entree('compose', { entres: noms, sortis: d.retirer ?? [], ...(passage ? passage.dit : {}) }, {
        ecarts: [...ecarts, ...(passage?.ecarts ?? [])], ...(passage && passage.jets.length > 0 ? { jets: passage.jets } : {}), annulable: dernier ? 'dernier' : 'toujours',
      })],
      ...(suites.length > 0 ? { suites } : {}),
    };
  },

  effectif: (j, d) => {
    const e = pnjEnCombat(j.l, d.ligne);
    if (!j.etat.lignes[d.ligne]) return NON.hors();
    if (!e) return NON.pasUnPnj('ligne');
    if (j.etat.phase === 'cours') return refus('combat_commence', 'L\'effectif se règle avant le début. En combat, faites entrer un autre groupe.');
    const tous = membresDe(e);
    const voulu = tous.length + d.delta;
    if (voulu < 1 || voulu > MEMBRES_MAX) return refus('effectif_impossible', `Un groupe a de 1 à ${MEMBRES_MAX} membres.`, 'delta');
    const dernier = Math.max(0, ...Object.keys(j.l.etat<EtatPnj>(entite(d.ligne))!.membres).map((m) => Number(m.slice(1))));
    if (dernier + d.delta > 99) return refus('effectif_impossible', 'Ce groupe a déjà trop changé.', 'delta');
    const ecarts = d.delta > 0
      ? Array.from({ length: d.delta }, (_, i) => valeur(entite(d.ligne), `/membres/m${dernier + i + 1}`, { pv: e.derive.pv_max, fuite: false }))
      : tous.slice(voulu).map((m) => valeur(entite(d.ligne), `/membres/${m}`));
    return j.une('effectif', { qui: d.ligne, nombre: voulu }, { ecarts });
  },

  // A member who lives on their own leaves the headcount of the squad, and goes on fighting beside it. The core makes the
  // participant (`participant_garder`), from the squad as it is; only then may the squad lose the member: hence two times.
  detacher: (j, d) => {
    const { etat, l } = j;
    const ligneE = etat.lignes[d.de];
    const e = l.etat<EtatPnj>(entite(d.de));
    if (!ligneE) return NON.hors();
    if (!estPnj(l, d.de) || !e) return NON.pasUnPnj('de');
    if (!e.membres[d.membre]) return refus('membre_inconnu', 'Ce membre n\'est pas dans le groupe.', 'membre');
    if (membresDe(e).length < 2) return refus('dernier_membre', 'C\'est le dernier de son groupe : gardez le groupe lui-même.', 'membre');
    const cle = `${d.de}.${d.membre}`;
    if (!parti(l, d.de, d.membre)) {
      return {
        entrees: [j.entree('detache', { de: d.de, membre: d.membre })],
        suites: [j.suite(`${MODULE_SOCLE}:participant_garder`, { cle: d.de, membre: d.membre }, false), j.suite('swn/sol:detacher', { de: d.de, membre: d.membre })],
      };
    }
    const { init, de, vue } = ligneE;
    return j.une('hors_escouade', { de: d.de, membre: d.membre, qui: cle }, { ecarts: [
      valeur(entite(d.de), `/membres/${d.membre}`),
      ...(etat.lignes[cle] ? [] : [j.pose(`/lignes/${cle}`, nouvelleLigne(j.saisie, vue, { init, de })), ...j.alias(cle)]),
      ...Object.entries(etat.etats).filter(([, x]) => x.sur === d.de && x.membre === d.membre)
        .flatMap(([nom]) => [j.pose(`/etats/${nom}/sur`, cle), j.pose(`/etats/${nom}/membre`, 'm1')]),
    ] });
  },

  presence: (j, d) => {
    const { etat, l } = j;
    const la = etat.lignes[d.qui];
    if (d.present === (la?.present ?? false)) return refus('deja_fait', d.present ? 'Il est déjà dans le combat.' : 'Il n\'est pas dans le combat.', 'present');
    if (!la && !estPj(l, d.qui) && !estPnj(l, d.qui)) return refus('genre_interdit', 'Un combat au sol prend des personnages et des PNJ.', 'qui');
    if (!d.present) {
      const passage = etat.phase === 'cours' && etat.courant === d.qui ? sansLui(j, d.qui) : null;
      return j.une('sorti', { qui: d.qui, ...(passage?.dit ?? {}) }, {
        ecarts: [j.pose(`/lignes/${d.qui}/present`, false), ...(passage?.ecarts ?? [])], ...(passage && passage.jets.length > 0 ? { jets: passage.jets } : {}), annulable: passage ? 'dernier' : 'toujours',
      });
    }
    const ecarts = la ? [j.pose(`/lignes/${d.qui}/present`, true)] : [j.pose(`/lignes/${d.qui}`, nouvelleLigne(j.saisie, estPj(l, d.qui) ? 'portrait' : 'silhouette')), ...j.alias(d.qui)];
    const jette = etat.phase === 'cours' && !estPj(l, d.qui) && (la?.init ?? null) === null;
    return { entrees: [j.entree('entre', { qui: d.qui }, { ecarts })], ...(jette ? { suites: [j.suite('swn/sol:initiative', { qui: d.qui, lancer: true })] } : {}) };
  },

  vue: (j, d) => (j.etat.lignes[d.qui] ? j.une('vue', { qui: d.qui, vue: d.vue }, { ecarts: [j.pose(`/lignes/${d.qui}/vue`, d.vue)] }) : NON.hors()),

  initiative: (j, d) => {
    const la = j.etat.lignes[d.qui];
    if (!la) return NON.hors();
    const poser = (init: number, de: number | null) => [j.pose(`/lignes/${d.qui}/init`, init), j.pose(`/lignes/${d.qui}/de`, de), j.pose(`/lignes/${d.qui}/rang`, null)];
    if (d.plus !== undefined) {
      const init = Math.max(1, (la.init ?? 0) + d.plus);
      return j.une('initiative', { qui: d.qui, total: init, a_la_main: true }, { ecarts: poser(init, null), annulable: 'dernier' });
    }
    const fiche = j.fiche(d.qui);
    const bonus = Number(fiche?.initiative) || 0;
    const formule = formuleDe('1d8', 1, bonus)!;
    let jet: Jet & { total: number };
    if (d.de !== undefined) jet = j.jetDit('initiative', d.de + bonus, { formule, bonus });
    else if (fiche) {
      const r = lancerInitiative(fiche, () => j.hasard.reel());
      jet = { cle: 'initiative', formule: r.des.length > 1 ? formuleDe('2d8', 1, bonus)! : formule, des: r.des.map((x) => ({ faces: 8, ...x })), bonus, total: r.total, source: j.source };
    } else jet = j.jet('initiative', '1d8');
    const init = Math.max(0, jet.total);
    const inscrit: Jet = { ...jet, sujet: d.qui, famille: 'initiative' };
    const pid = fiche ? j.nomme(d.qui) : null;
    return j.une('initiative', { qui: d.qui, total: init }, {
      jets: [inscrit], ecarts: poser(init, d.de ?? (jet.des ?? []).find((x) => x.garde)!.valeur), annulable: 'dernier',
      ...(pid === null ? {} : { public: { table: { modele: 'swn.sol.initiative', donnees: { qui: pid, total: init, jets: j.publics(d.qui, [inscrit]) } } } }),
    });
  },

  departager: (j, d) => {
    const groupes = egalites(j.l, j.etat).filter((g) => g.init === d.init);
    if (groupes.length === 0) return refus('pas_d_egalite', 'Personne n\'est à égalité à cette initiative.', 'init');
    const jets: Jet[] = [];
    const rangs = (cles: readonly string[]) => cles.map((cle, i) => j.pose(`/lignes/${cle}/rang`, i));
    if (d.ordre) {
      const vus = d.ordre;
      if (!groupes.some((g) => g.cles.length === vus.length && g.cles.every((c) => vus.includes(c)))) return refus('ordre_incomplet', 'L\'ordre nomme exactement ceux qui sont à égalité.', 'ordre');
      return j.une('departage', { init: d.init, ordre: vus }, { ecarts: rangs(vus), annulable: 'dernier' });
    }
    /** Everyone rolls again, the best ahead, and those still tied start over. After eight rolls, the order of entry holds. */
    const trancher = (cles: readonly string[], tour: number): string[] => {
      if (cles.length < 2 || tour > 8 || jets.length + cles.length > 64) return [...cles];
      const faits = cles.map((cle) => { const jet = j.jet(`relance.${tour}.${cle}`, '1d8', { sujet: cle, famille: 'initiative' }); jets.push(jet); return { cle, n: jet.total }; });
      return [...new Set(faits.map((x) => x.n))].sort((a, b) => b - a).flatMap((n) => trancher(faits.filter((x) => x.n === n).map((x) => x.cle), tour + 1));
    };
    const ordres = groupes.map((g) => trancher(g.cles, 1));
    return j.une('departage', { init: d.init, ordre: ordres.flat() }, { jets, ecarts: ordres.flatMap(rangs), annulable: 'dernier' });
  },

  // The initiative of the characters is not waited for: one who has none plays at 0, and the screen says so.
  debuter: (j) => {
    const { etat, l } = j;
    if (etat.phase === 'cours') return refus('deja_commence', 'Le combat a déjà commencé.');
    const jouent = ordreDe(l, etat);
    if (!jouent.some((c) => estPj(l, c)) || jouent.every((c) => estPj(l, c))) return refus('combat_incomplet', 'Il faut au moins un personnage et un groupe pour commencer.');
    const jets: Jet[] = [];
    const lignes = { ...etat.lignes };
    const ecarts: Ecart[] = [];
    for (const cle of jouent) {
      if (estPj(l, cle) || lignes[cle]!.init !== null) continue;
      const jet = j.jet(`initiative.${cle}`, '1d8', { sujet: cle, famille: 'initiative' });
      jets.push(jet);
      lignes[cle] = { ...lignes[cle]!, init: jet.total, de: jet.total };
      ecarts.push(j.pose(`/lignes/${cle}/init`, jet.total), j.pose(`/lignes/${cle}/de`, jet.total));
    }
    const premier = ordreDe(l, { ...etat, lignes })[0]!;
    return j.une('debut', { a: premier, round: 1 }, {
      ou: { repere: 'debut' }, annulable: 'dernier', ...(jets.length > 0 ? { jets } : {}),
      ecarts: [j.pose('/phase', 'cours'), j.pose('/round', 1), j.pose('/pas', 1), j.pose('/courant', premier), ...ecarts, ...Object.keys(etat.lignes).flatMap((cle) => recharger(l, cle, 'combat'))],
      public: { table: { modele: 'swn.sol.debut', donnees: { round: 1 } } },
    });
  },

  suivant: (j, d) => {
    if (j.etat.phase !== 'cours') return refus('pas_commence', 'Le combat n\'a pas commencé.');
    if (d.depuis_pas !== j.etat.pas) return refus('pas_change', 'Le tour est déjà passé.', 'depuis_pas');
    const suite = quiSuit(j.l, j.etat, j.etat.courant);
    if (!suite) return refus('personne_a_jouer', 'Plus personne ne peut jouer.');
    const { ecarts, jets, dit } = passer(j, suite.a, suite.boucle);
    return j.une('tour', dit, { ecarts, ...(jets.length > 0 ? { jets } : {}), annulable: 'dernier' });
  },

  donner_la_main: (j, d) => {
    if (j.etat.phase !== 'cours') return refus('pas_commence', 'Le combat n\'a pas commencé.');
    if (d.a === j.etat.courant) return refus('deja_fait', 'C\'est déjà son tour.', 'a');
    if (!peutJouer(j.l, j.etat, d.a)) return refus('ne_joue_pas', 'Il n\'est pas en état de jouer.', 'a');
    const { ecarts, jets, dit } = passer(j, d.a, false);
    return j.une('main', dit, { ecarts, ...(jets.length > 0 ? { jets } : {}), annulable: 'dernier' });
  },

  attaquer: (j, d) => {
    const { etat, l } = j;
    const e = pnjEnCombat(l, d.de);
    if (!etat.lignes[d.de]?.present) return NON.hors();
    if (!e) return NON.pasUnPnj('de');
    const p = profilEnJeu(e);
    const action = p.actions.find((a) => a.cle === d.arme);
    if (!action) return refus('arme_inconnue', 'Ce groupe n\'a pas cette arme.', 'arme');
    const cles = action.t === 'serie' ? action.serie : [action.cle];
    const coups = cles.map((k) => p.actions.find((a) => a.cle === k)).filter((a): a is Extract<Action, { t: 'arme' | 'naturelle' }> => a?.t === 'arme' || a?.t === 'naturelle');
    if (coups.length !== cles.length) return refus('pas_une_attaque', 'Cette action ne fait pas de tir : elle se joue comme une action.', 'arme');
    const jouees = [...new Set([action.cle, ...cles])];
    for (const k of jouees) { const non = empechement(e, k, j.moment); if (non) return refus(non.code, non.raison, 'arme'); }
    const la = debout(e);
    if (d.membres?.some((m) => !la.includes(m))) return refus('membre_a_terre', 'Un de ces membres n\'est pas debout.', 'membres');
    // Named one by one, the GM's word goes; otherwise one who is stunned does not shoot with their group.
    const tireurs = d.membres ? la.filter((m) => d.membres!.includes(m)) : la.filter((m) => !sonne(etat, d.de, m));
    if (tireurs.length === 0) return la.length === 0 ? NON.personne() : refus('tous_sonnes', 'Tous ceux qui sont debout sont sonnés.', 'membres');
    const prevus = coups.flatMap((a) => (a.par === 'escouade' ? [null] : tireurs).flatMap((m) => Array.from({ length: a.fois ?? 1 }, (_, i) => ({ a, m, i }))));
    if (prevus.length > 32) return refus('trop_de_tirs', 'Trop de tirs d\'un coup : 32 au plus. Faites-les tirer en deux fois.', 'membres');
    const jets: Jet[] = [];
    const ecarts: Ecart[] = [];
    for (const [n, { a, m }] of prevus.entries()) {
      const bonus = a.toucher ?? p.attaque;
      const formule = a.degats ? formuleDe(a.degats, multiple(a.degats, { membre_debout: la.length, point_depense: 1, cible: 1 }), ajoutDegats(p, a)) : null;
      const plus = { sujet: d.de, famille: 'combat', sys: { ...(m === null ? {} : { membre: m }), arme: a.cle } };
      const { jet, de } = j.d20(`toucher.${n + 1}`, bonus, plus);
      jets.push(jet);
      const deg = formule === null ? null : j.jet(`degats.${n + 1}`, formule, { sujet: d.de, famille: 'combat' }, de === 20);
      if (deg) jets.push(deg);
      const pose: Tir = { de: d.de, membre: m, arme: a.cle, nom: a.nom, formule, bonus, toucher: jet.total, naturel: de, degats: deg?.total ?? null, round: etat.round, regle: null };
      ecarts.push(j.pose(`/tirs/${j.hasard.cle()}`, pose));
    }
    return j.une('attaque', { de: d.de, arme: action.nom, tirs: prevus.length }, { jets, ecarts: [...ecarts, ...jouees.flatMap((k) => ecartsAction(e, d.de, k, j.moment))] });
  },

  tir_joueur: (j, d) => {
    const de = j.c.acteur.pour;
    if (de === undefined || !estPj(j.l, de)) return refus('sans_tireur', 'Dire quel personnage tire.', 'pour');
    if (!j.etat.lignes[de]?.present) return NON.hors();
    const arme = d.arme === undefined ? undefined : armeDe(j.fiche(de)!, d.arme);
    if (d.arme !== undefined && !arme) return refus('arme_inconnue', 'Cette arme n\'est pas à portée de main.', 'arme');
    const ouvert: Tir = {
      de, membre: null, arme: d.arme ?? null, nom: arme ? String(arme.nom) : null, formule: arme ? formuleDe(String(arme.degats), 1, 0) : null,
      bonus: typeof arme?.toucher === 'number' ? arme.toucher : null, toucher: null, naturel: null, degats: null, round: j.etat.round, regle: null,
    };
    return tirer(j, ouvert, d, j.hasard.cle(), 'tir');
  },

  tir_completer: (j, d) => {
    const t = j.etat.tirs[d.tir];
    if (!t) return NON.tir();
    if (t.regle) return refus('tir_regle', 'Ce tir est déjà réglé : changez son règlement.', 'tir');
    return tirer(j, t, d, d.tir, 'tir_complete');
  },

  // The GM settles, and « change » is the same command with `remplace`: it is decided on the fight without the first one.
  regler: (j, d) => {
    const t = j.etat.tirs[d.tir];
    if (!t) return NON.tir();
    if (t.regle) return refus('deja_regle', 'Ce tir est déjà réglé.', 'tir');
    const nom = j.hasard.cle();
    const { round } = j.etat;
    const de = j.nomme(t.de);
    const numero = numeroDe(j.l, t.de, t.membre);
    const poser = (r: Omit<z.infer<typeof regle>, 'cle' | 'round'>): Ecart => j.pose(`/tirs/${d.tir}/regle`, { cle: nom, round, ...r });
    if (!d.sur) {
      return j.une('rate', { de: t.de, ...(numero === null ? {} : { membre: numero }) }, {
        ecarts: [poser({ res: 'rate', sur: null, membre: null, degats: 0, perdu: 0, reaction: null })], ...(de === null ? {} : { public: { table: { modele: 'swn.sol.rate', donnees: { de } } } }),
      });
    }
    const { qui } = d.sur;
    if (!j.etat.lignes[qui]?.present) return NON.hors();
    const r = d.reaction;
    const degats = r ? r.degats : d.degats ?? t.degats;
    if (degats === null) return refus('sans_degats', 'Dire d\'abord les dégâts de ce tir.', 'degats');
    const encaisse = new Encaisse(j, t.de);
    const effet = encaisse.prendre(qui, d.sur.membre, degats);
    if (!effet) return d.sur.membre === undefined ? NON.personne() : refus('membre_a_terre', 'Ce membre n\'est plus en état d\'être touché.', 'sur');
    const { ecarts, mesures } = encaisse;
    const suites: Commande[] = [];
    if (r) {
      const e = pjDe(j.l, qui);
      if (!e) return refus('pas_un_personnage', 'Seul un personnage répond à un tir reçu.', 'reaction');
      const prix = r.cout ?? COUT_RELANCE;
      const non = impayable(j.l, e, prix);
      if (non) return non;
      const paye = payer(j, qui, { cout: prix, nom: r.nom }, ecarts.length);
      ecarts.push(...paye.ecarts);
      mesures.push(...paye.mesures);
      suites.push(...paye.suites);
    }
    const res = r && !r.touche ? 'rate' : 'applique';
    const sur = j.nomme(qui);
    const soi: Record<string, PartLue> = res === 'applique' && estPj(j.l, qui) && sur !== null
      ? { [qui]: { modele: 'swn.sol.touche_soi', donnees: { de, sur, perdu: effet.perdu, reste: encaisse.reste(qui) } } } : {};
    const table: PartLue | null = res === 'rate' ? (de === null ? null : { modele: 'swn.sol.rate', donnees: { de } })
      : sur === null ? null : { modele: 'swn.sol.touche', donnees: { de, sur, ...(effet.tombe ? { a_terre: true } : {}) } };
    const pare = r && 'effet' in r ? { effet: r.effet } : {};
    return suivie(j.une(res === 'applique' ? 'touche' : 'effet' in pare ? 'pare' : 'rate', {
      de: t.de, ...(numero === null ? {} : { de_membre: numero }), sur: qui, ...(numeroDe(j.l, qui, effet.membre) === null ? {} : { membre: effet.membre }),
      degats, perdu: effet.perdu, ...(effet.absorbe > 0 ? { absorbe: effet.absorbe } : {}), tombe: effet.tombe, ...(r ? { reaction: r.nom, ...pare } : {}),
    }, {
      ecarts: [...ecarts, poser({ res, sur: qui, membre: effet.membre, degats, perdu: effet.perdu, reaction: r ?? null }), ...encaisse.moral()], ...(mesures.length > 0 ? { mesures } : {}),
      ...(table || Object.keys(soi).length > 0 ? { public: { table, ...(Object.keys(soi).length > 0 ? { soi } : {}) } } : {}),
    }), suites);
  },

  // The answer of a player. It is written INSIDE the settlement it answers, and it is its daughter (`suit`): settlement undone
  // or changed, the answer and its Effort go with it. It moves no hit point: the GM settles again (`reglementApresReaction`).
  reaction: (j, d) => {
    const t = j.etat.tirs[d.tir];
    const non = reponseImpossible(j, d);
    if (non || !t) return non ?? NON.tir();
    const qui = t.regle!.sur!;
    const pouvoir = reactionsPour(j.l, t).find((r) => r.cle === d.reaction);
    if (!pouvoir) {
      const e = pjDe(j.l, qui)!;
      const connu = defensesDe(e, j.l.systeme).find((r) => r.cle === d.reaction);
      return (connu ? impayable(j.l, e, connu.cout) : null) ?? refus('reaction_indisponible', 'Ce pouvoir ne peut rien contre ce tir.', 'reaction');
    }
    const { cle, nom, effet, cout: prix } = pouvoir;
    const jets: Jet[] = [];
    let jouee: ReactionJouee;
    if (effet === 'relance') {
      const ca = j.ca(qui);
      const { jet, de } = j.d20('relance', t.bonus!, { sujet: t.de, seuil: ca, famille: 'combat' });
      jets.push(jet);
      const touche = relanceTouche(de, jet.total, ca);
      jouee = { pouvoir: cle, nom, de, total: jet.total, ca, touche, degats: touche ? degatsMinimum(t.formule!) : 0, ...(prix === COUT_RELANCE ? {} : { cout: prix }) };
    } else {
      const { degats: recus } = t.regle!;
      if (typeof pouvoir.absorbe === 'string') jets.push(j.jet('absorbe', pouvoir.absorbe, { sujet: qui, famille: 'combat' }));
      const pris = effet === 'annule' ? recus : Math.min(recus, jets[0]?.total ?? Number(pouvoir.absorbe));
      jouee = { pouvoir: cle, nom, effet, absorbe: pris, touche: recus > pris, degats: recus - pris, cout: prix };
    }
    const { touche, degats } = jouee;
    const paye = payer(j, qui, { cout: prix, nom }, 0);
    return suivie(j.une('reaction', { qui, nom, ...('effet' in jouee ? { effet: jouee.effet, absorbe: jouee.absorbe } : { total: jouee.total, ca: jouee.ca }), touche, degats }, {
      ...(jets.length > 0 ? { jets } : {}), ecarts: [...paye.ecarts, j.pose(`/tirs/${d.tir}/regle/reaction`, jouee)], ...(paye.mesures.length > 0 ? { mesures: paye.mesures } : {}),
      public: { table: { modele: 'swn.sol.reaction', donnees: { qui: j.l.participant(qui)!.pid, evite: !touche, ...(effet === 'absorbe' ? { absorbe: true } : {}) } } },
    }), paye.suites);
  },
  sans_reaction: (j, d) => reponseImpossible(j, d)
    ?? j.une('sans_reaction', { qui: j.etat.tirs[d.tir]!.regle!.sur }, { ecarts: [j.pose(`/tirs/${d.tir}/regle/reaction`, { pouvoir: null })] }),

  // Rolls and shows. It never says who holds and who runs: the GM reads.
  test: (j, d) => {
    if (!j.etat.lignes[d.qui]) return NON.hors();
    const e = pnjEnCombat(j.l, d.qui);
    if (!e) return NON.pasUnPnj('qui');
    if (d.membre !== undefined && !e.membres[d.membre]) return refus('membre_inconnu', 'Ce membre n\'est pas dans le groupe.', 'membre');
    const p = profilEnJeu(e);
    const { genre } = d;
    const plus = { sujet: d.qui, famille: genre === 'moral' || genre === 'competence' ? genre : 'sauvegarde' };
    if (genre === 'competence') {
      const jet = d.total === undefined ? j.jet('competence', formuleDe('2d6', 1, p.competence ?? 0)!, plus) : j.jetDit('competence', d.total, plus);
      return j.une('test', { qui: d.qui, genre, resultats: [{ total: jet.total }] }, { jets: [jet] });
    }
    const seuil = genre === 'moral' ? p.moral : p.sauvegardes[genre];
    if (seuil === null) return refus('sans_moral', 'Ce profil ne teste jamais son moral.', 'genre');
    const qui = d.membre === undefined ? debout(e) : [d.membre];
    if (qui.length === 0) return NON.personne();
    const jets = d.total !== undefined ? [j.jetDit(genre, d.total, { ...plus, seuil })]
      : qui.map((m) => (genre === 'moral' ? j.jet(`moral.${m}`, '2d6', { ...plus, seuil }) : j.d20(`${genre}.${m}`, 0, { ...plus, seuil }).jet));
    const membres = d.total !== undefined && d.membre === undefined ? [undefined] : qui;
    // A test asked for before any loss answers no reminder: the first loss will still call for its own.
    const atteint = genre === 'moral' ? Math.max(seuilDeMoral(e), j.etat.moral[d.qui]?.seuil ?? 0) : 0;
    return j.une('test', { qui: d.qui, genre, seuil, resultats: jets.map((x, i) => ({ ...(membres[i] === undefined || membresDe(e).length < 2 ? {} : { membre: membres[i] }), total: x.total })) }, {
      jets, ecarts: atteint > 0 ? [j.pose(`/moral/${d.qui}`, { seuil: atteint, perte_round: j.etat.moral[d.qui]?.perte_round ?? j.etat.round, teste: true })] : [],
    });
  },

  // The trigger is noted, and the profile in play reads it. Its effects are said, never applied: the GM plays them.
  declencher: (j, d) => {
    if (!j.etat.lignes[d.qui]) return NON.hors();
    const e = pnjEnCombat(j.l, d.qui);
    if (!e) return NON.pasUnPnj('qui');
    const x = Object.hasOwn(e.profil.declencheurs, d.declencheur) ? e.profil.declencheurs[d.declencheur]! : undefined;
    if (!x) return refus('declencheur_inconnu', 'Ce PNJ n\'a pas ce déclencheur.', 'declencheur');
    if (x.une_fois !== false && e.declenches[d.declencheur]) return refus('deja_declenche', 'Il a déjà été joué.', 'declencheur');
    return j.une('declencheur', { qui: d.qui, nom: x.nom, ...(x.tactique === undefined ? {} : { tactique: x.tactique }) }, { ecarts: ecartsDeclencheur(e, d.qui, d.declencheur, j.moment) });
  },

  // Everything comes from the profile: the cost, the dice, the save, the states. Whoever is hit waits for the GM's choice.
  action_pnj: (j, d) => {
    const { l, etat } = j;
    const e = pnjEnCombat(l, d.de);
    if (!etat.lignes[d.de]?.present) return NON.hors();
    if (!e) return NON.pasUnPnj('de');
    const p = profilEnJeu(e);
    const a = p.actions.find((x) => x.cle === d.action);
    const non = empechement(e, d.action, j.moment);
    if (!a || non) return refus(non!.code, non!.raison, 'action');
    if (a.t !== 'zone' && a.t !== 'pouvoir') return refus('une_attaque', 'C\'est une attaque : elle se règle tir par tir.', 'action');
    const auteur = d.membre ?? debout(e)[0];
    if (auteur === undefined || (e.membres[auteur]?.pv ?? 0) === 0) return NON.personne();
    const effets = a.effets ?? [];
    const de = <T extends EffetProfil['t']>(t: T) => effets.filter((x): x is Extract<EffetProfil, { t: T }> => x.t === t);
    const sauvegarde = a.sauvegarde?.type ?? null;
    const sur = d.sur ?? (a.t === 'pouvoir' && a.cible === 'soi' ? [{ qui: d.de, membre: auteur }] : []);
    const v = viser(j, sur, sauvegarde);
    if ('refus' in v) return v;
    const compte = { membre_debout: debout(e).length, point_depense: (a.couts ?? []).reduce((n, c) => n + c.montant, 0), cible: v.cibles.length };
    const jets: Jet[] = [...v.jets];
    const plus = { sujet: d.de, famille: 'combat' };
    if (a.t === 'pouvoir' && a.toucher !== undefined) jets.push(j.d20('toucher', a.toucher, plus).jet);
    const formules = [...(a.t === 'zone' && a.degats !== undefined ? [a.degats] : []), ...de('degats').map((x) => x.formule)]
      .map((f, i) => formuleDe(f, multiple(f, compte), i === 0 ? ajoutDegats(p, a) : 0)).filter((f) => f !== null);
    const faits = formules.map((f, i) => { const x = j.jet(`degats.${i + 1}`, f, plus); jets.push(x); return x.total; });
    const soins = de('soin').map((x, i) => { const r = j.jet(`soin.${i + 1}`, formuleDe(x.formule, multiple(x.formule, compte), 0)!, plus); jets.push(r); return r.total; });
    const etats = de('etat').map((x) => etatDeLEffet(x, etat.round));
    const ecarts: Ecart[] = ecartsAction(e, d.de, d.action, j.moment);
    for (const x of de('ressource')) if (e.ressources[x.ressource]) ecarts.push(nombre(entite(d.de), `/ressources/${x.ressource}/reste`, x.delta, [0, { chemin: `/ressources/${x.ressource}/max` }]));
    const degats = faits.length === 0 ? null : faits.reduce((s, n) => s + n, 0);
    if (degats !== null || etats.length > 0) {
      const pose: Zone = {
        genre: 'action', de: d.de, membre: auteur, nom: a.nom, action: a.cle, total: null, a_cote: null, formule: formules[0] ?? null, degats, sauvegarde, etats, cibles: v.cibles, round: etat.round,
      };
      ecarts.push(j.pose(`/attentes/${j.hasard.cle()}`, pose));
    }
    let appeles = 0;
    for (const x of de('invocation')) {
      const n = typeof x.nombre === 'number' ? x.nombre : j.jet(`invocation.${x.profil}`, formuleDe(x.nombre, 1, 0)!, plus);
      if (typeof n !== 'number') jets.push(n);
      const nombreAppele = Math.min(MEMBRES_MAX, Math.max(1, typeof n === 'number' ? n : n.total));
      appeles += nombreAppele;
      ecarts.push(j.pose(`/attentes/${j.hasard.cle()}`, { genre: 'invocation', de: d.de, action: a.cle, nom: a.nom, profil: x.profil, nombre: nombreAppele, round: etat.round }));
    }
    const textes = de('texte').map((x) => x.dit);
    return j.une('action', {
      de: d.de, nom: a.nom, ...(degats === null ? {} : { degats }), ...(v.cibles.length > 0 && a.t === 'zone' ? { cibles: v.cibles.length } : {}), ...(soins.length > 0 ? { soin: soins.reduce((s, n) => s + n, 0) } : {}),
      ...(appeles > 0 ? { appeles } : {}), ...(textes.length > 0 ? { textes } : {}),
    }, { ecarts, ...(jets.length > 0 ? { jets } : {}) });
  },

  invoquer: (j, d) => {
    if (!j.etat.lignes[d.de]) return NON.hors();
    if (d.attente !== undefined && j.etat.attentes[d.attente]?.genre !== 'invocation') return NON.attente();
    return {
      entrees: [j.entree('invoque', { de: d.de, nom: d.ligne.nom ?? j.l.systeme.profils?.[(d.ligne.profil ?? d.ligne.pnj)!]?.nom ?? d.ligne.cle }, { ecarts: d.attente === undefined ? [] : [j.pose(`/attentes/${d.attente}`)] })],
      // Entering, and rolling an initiative if the fight runs, are what `composer` does.
      suites: [j.suite('swn/sol:composer', { ajouter: [d.ligne] })],
    };
  },

  etat_poser: (j, d) => {
    const { etat, l } = j;
    if (!etat.lignes[d.sur]) return NON.hors();
    const e = pnjEnCombat(l, d.sur);
    if (d.membre !== undefined && !e?.membres[d.membre]) return refus('membre_inconnu', 'Ce membre n\'est pas dans le groupe.', 'membre');
    const connu = Object.hasOwn(ETATS_SOL, d.etat) ? ETATS_SOL[d.etat] : undefined;
    const nom = d.nom ?? connu?.nom;
    if (nom === undefined) return refus('etat_sans_nom', 'Dire comment cet état s\'appelle.', 'nom');
    const dit = d.dit ?? connu?.dit;
    const quoi: EtatAPoser = { etat: d.etat, nom, ...(dit === undefined ? {} : { dit }), fin: d.fin ?? (d.etat === 'sonne' ? SONNE.fin : null) };
    return j.une('etat_pose', { sur: d.sur, ...(numeroDe(j.l, d.sur, d.membre) === null ? {} : { membre: d.membre }), nom, ...(quoi.fin?.round === undefined ? {} : { round: quoi.fin.round }) }, {
      ecarts: [poserEtat(j, quoi, d.sur, d.membre ?? null, d.de ?? null)],
    });
  },
  etat_retirer: (j, d) => {
    const e = j.etat.etats[d.etat];
    return e ? j.une('etat_retire', { sur: e.sur, ...(numeroDe(j.l, e.sur, e.membre) === null ? {} : { membre: e.membre }), nom: e.nom }, { ecarts: [j.pose(`/etats/${d.etat}`)] }) : refus('etat_inconnu', 'Cet état n\'est plus là.', 'etat');
  },

  // The player throws, and says nothing of who is in it. A smoke has nobody to choose: its cloud is there at once.
  grenade_lancer: (j, d) => {
    const de = j.c.acteur.pour;
    const e = de === undefined ? undefined : pjDe(j.l, de);
    if (de === undefined || !e) return refus('sans_tireur', 'Dire quel personnage lance.', 'pour');
    if (!j.etat.lignes[de]?.present) return NON.hors();
    const objet = objetDeLigne(e, d.ligne, j.l.systeme);
    if (!objet || objet.qte === 0) return refus('stock_insuffisant', 'Il n\'en a plus.', 'ligne');
    if (objet.lieu !== 'pret') return refus('pas_sur_lui', `« ${objet.nom} » n'est pas à portée de main.`, 'ligne');
    const g = grenadeDe(objet.id, j.l.systeme);
    if (!g) return refus('pas_une_grenade', `« ${objet.nom} » ne se lance pas ainsi.`, 'ligne');
    const plus = { sujet: de, famille: 'combat' };
    const jets: Jet[] = [];
    if (g.genre !== 'fumigene' && d.total !== undefined) jets.push(d.total === 'lancer' ? j.d20('lancer', bonusDeLancer(j.fiche(de)!, g), plus).jet : j.jetDit('lancer', d.total, plus));
    const jete = jets[0]?.total ?? null;
    const nom = j.hasard.cle();
    const pose: Zone = {
      genre: 'grenade', de, membre: null, nom: objet.nom, action: null, total: jete, a_cote: null, formule: g.formule, degats: null, sauvegarde: 'evasion',
      etats: g.genre === 'paralysante' ? [SONNE] : [], cibles: [], round: j.etat.round,
    };
    return j.une('grenade_lancee', { de, nom: objet.nom, ...(jete === null ? {} : { total: jete }) }, {
      ...(jets.length > 0 ? { jets } : {}), durables: [durableConsommer(entite(de), d.ligne, 1)],
      ecarts: [ecartStock(entite(de), d.ligne, -1), g.genre === 'fumigene' ? j.pose(`/nuages/${nom}`, { de, nom: objet.nom, rounds: ROUNDS_FUMEE }) : j.pose(`/attentes/${nom}`, pose)],
      public: { table: { modele: 'swn.sol.grenade', donnees: { de: j.l.participant(de)!.pid, nom: objet.nom, jets: j.publics(de, jets) } } },
    });
  },

  // Between the throw and the choice (not in the table of the model): where it fell, what it does, who is in it and their saves.
  // The GM must have READ these rolls to choose, so they cannot be made by the command that carries the choice.
  grenade_cibles: (j, d) => {
    const a = j.etat.attentes[d.attente];
    if (!a || a.genre === 'invocation') return NON.attente();
    const jets: Jet[] = [];
    const suite: Zone = { ...a };
    if (d.a_cote === false) suite.a_cote = null;
    if (d.a_cote === true) {
      const [m, sens] = [j.jet('ecart', '1d10', { sujet: a.de }), j.jet('direction', '1d8', { sujet: a.de })];
      jets.push(m, sens);
      suite.a_cote = { metres: m.total, direction: sens.total };
    }
    if (d.cibles) {
      const v = viser(j, d.cibles, a.sauvegarde, a.cibles);
      if ('refus' in v) return v;
      jets.push(...v.jets);
      suite.cibles = v.cibles;
    }
    if (d.degats !== undefined) suite.degats = d.degats;
    else if (d.cibles && a.formule !== null && a.degats === null) { const x = j.jet('degats', a.formule, { sujet: a.de, famille: 'combat' }); jets.push(x); suite.degats = x.total; }
    return j.une('grenade_vise', { de: a.de, nom: a.nom, cibles: suite.cibles.length, ...(suite.degats === null ? {} : { degats: suite.degats }), ...(d.a_cote === true ? { a_cote: suite.a_cote } : {}) }, {
      ...(jets.length > 0 ? { jets } : {}), ecarts: [j.pose(`/attentes/${d.attente}`, suite)],
    });
  },

  // The GM says what each one takes; nothing is chosen before them. `tout` takes the states of an action too, `moitie` never does.
  grenade: (j, d) => {
    const a = j.etat.attentes[d.attente];
    if (!a || a.genre === 'invocation') return NON.attente();
    const jets: Jet[] = [];
    const blesse = d.cibles.some((c) => c.choix === 'tout' || c.choix === 'moitie');
    let degats = d.degats ?? a.degats;
    if (degats === null && blesse && a.formule !== null) { const x = j.jet('degats', a.formule, { sujet: a.de, famille: 'combat' }); jets.push(x); degats = x.total; }
    const encaisse = new Encaisse(j, a.de);
    const poses: Ecart[] = [];
    const vus = new Set<string>();
    const touches: { qui: string; membre?: string; choix: string; perdu: number }[] = [];
    for (const c of d.cibles) {
      if (!j.etat.lignes[c.qui]) return NON.hors();
      const e = pnjEnCombat(j.l, c.qui);
      const m = e ? c.membre ?? (debout(e).length === 1 ? debout(e)[0] : undefined) : undefined;
      if (e && (m === undefined || !e.membres[m])) return refus('membre_requis', 'Dire quel membre du groupe est dedans.', 'cibles');
      if (vus.has(`${c.qui} ${m}`)) return refus('cible_en_double', 'La même cible est là deux fois.', 'cibles');
      vus.add(`${c.qui} ${m}`);
      const connue = a.cibles.find((x) => x.qui === c.qui && x.membre === (m ?? null));
      const seuil = a.sauvegarde === null ? undefined : connue?.seuil ?? (e ? profilEnJeu(e).sauvegardes[a.sauvegarde] : Number(j.fiche(c.qui)?.sauvegardes?.[a.sauvegarde]) || undefined);
      const plus = { sujet: c.qui, famille: 'sauvegarde', ...(seuil === undefined ? {} : { seuil }), ...(m === undefined ? {} : { sys: { membre: m } }) };
      const cle = `sauvegarde.${vus.size}`;
      if (c.total !== undefined) jets.push(j.jetDit(cle, c.total, plus));
      else if (e && a.sauvegarde !== null && (connue?.jet ?? null) === null) jets.push(j.d20(cle, 0, plus).jet);
      const plein = degats ?? 0;
      const { tout, moitie } = a.genre === 'grenade' ? degatsExplosive(plein, j.ca(c.qui)) : { tout: plein, moitie: Math.floor(plein / 2) };
      const pris = c.choix === 'tout' ? tout : c.choix === 'moitie' ? moitie : 0;
      const effet = pris > 0 ? encaisse.prendre(c.qui, m, pris) : null;
      if (pris > 0 && !effet) return refus('membre_a_terre', 'Une des cibles n\'est plus en état d\'être touchée.', 'cibles');
      const etats = c.choix === 'sonne' && a.etats.length === 0 ? [SONNE] : c.choix === 'tout' || c.choix === 'sonne' ? a.etats : [];
      poses.push(...etats.map((x) => poserEtat(j, x, c.qui, m ?? null, a.de)));
      touches.push({ qui: c.qui, ...(m === undefined || membresDe(e!).length < 2 ? {} : { membre: m }), choix: c.choix, perdu: effet?.perdu ?? 0 });
    }
    const atteints = touches.filter((x) => x.choix !== 'rien');
    const de = j.nomme(a.de);
    const soi = Object.fromEntries(atteints.filter((x) => estPj(j.l, x.qui)).flatMap((x) => {
      const sur = j.nomme(x.qui);
      return sur === null ? [] : [[x.qui, { modele: 'swn.sol.touche_soi', donnees: { de, sur, perdu: x.perdu, reste: encaisse.reste(x.qui) } }]];
    }));
    const vusTable = [...new Set(atteints.flatMap((x) => j.nomme(x.qui) ?? []))];
    return j.une('grenade', { de: a.de, nom: a.nom, ...(degats === null ? {} : { degats }), touches }, {
      ...(jets.length > 0 ? { jets } : {}), ecarts: [...encaisse.ecarts, ...poses, j.pose(`/attentes/${d.attente}`), ...encaisse.moral()], ...(encaisse.mesures.length > 0 ? { mesures: encaisse.mesures } : {}),
      ...(vusTable.length > 0 ? { public: { table: { modele: 'swn.sol.zone', donnees: { de, touches: vusTable } }, ...(Object.keys(soi).length > 0 ? { soi } : {}) } } : {}),
    });
  },

  nuage: (j, d) => {
    const n = j.etat.nuages[d.nuage];
    if (!n) return refus('nuage_inconnu', 'Cette fumée n\'est plus là.', 'nuage');
    const rounds = Math.min(99, n.rounds + d.delta);
    return j.une('nuage', { nom: n.nom, rounds: Math.max(0, rounds) }, { ecarts: [rounds <= 0 ? j.pose(`/nuages/${d.nuage}`) : j.pose(`/nuages/${d.nuage}/rounds`, rounds)] });
  },
};

const poserEtat = (j: Coupe, e: EtatAPoser, sur: string, m: string | null, de: string | null): Ecart =>
  j.pose(`/etats/${j.hasard.cle()}`, { ...e, sur, membre: m, de, pas: j.etat.pas, round: j.etat.round });

/** The throw of a grenade: the attack bonus, the skill of its weapon when the catalogue names one, the attribute. */
function bonusDeLancer(fiche: Fiche, g: { competence: string | null; attribut: string }): number {
  const niveau = g.competence === null ? 0 : (fiche.competences as { cle: string; niveau: number }[] | undefined)?.find((c) => c.cle === g.competence)?.niveau ?? -2;
  return (Number(fiche.bonus_attaque) || 0) + niveau + (Number(fiche.mods?.[g.attribut]) || 0);
}

/**
 * A shot, opened or completed: a total said at the table is taken as it is; one left to the app is rolled. A natural 20 the app
 * rolled doubles the damage dice the app rolls, never an amount someone said.
 */
function tirer(j: Coupe, t: Tir, d: { toucher?: number | 'lancer' | undefined; degats?: number | 'lancer' | undefined }, nom: string, modele: string): Decision {
  const pj = estPj(j.l, t.de);
  const plus = { sujet: t.de, famille: 'combat', ...(t.arme === null ? {} : { sys: { arme: t.arme } }) };
  const jets: Jet[] = [];
  const suite: Tir = { ...t };
  if (d.toucher === 'lancer') {
    if (t.bonus === null) return refus('sans_jet_pour_toucher', 'Cette arme n\'a pas de jet pour toucher que l\'app sache faire.', 'toucher');
    const { jet, de } = j.d20('toucher', t.bonus, plus);
    jets.push(jet);
    suite.toucher = jet.total;
    suite.naturel = de;
  } else if (d.toucher !== undefined) {
    jets.push(j.jetDit('toucher', d.toucher, plus));
    suite.toucher = d.toucher;
    suite.naturel = null;
  }
  if (d.degats === 'lancer') {
    if (t.formule === null) return refus('sans_des', 'Cette arme n\'a pas de dés de dégâts que l\'app sache lancer.', 'degats');
    const jet = j.jet('degats', t.formule, plus, suite.naturel === 20);
    jets.push(jet);
    suite.degats = jet.total;
  } else if (d.degats !== undefined) {
    jets.push(j.jetDit('degats', d.degats, plus));
    suite.degats = d.degats;
  }
  const pid = pj ? j.nomme(t.de) : null;
  return j.une(modele, { de: t.de, ...(t.nom === null ? {} : { arme: t.nom }), ...(suite.toucher === null ? {} : { toucher: suite.toucher }), ...(suite.naturel === 20 ? { vingt: true } : {}), ...(suite.degats === null ? {} : { degats: suite.degats }) }, {
    ...(jets.length > 0 ? { jets } : {}), ecarts: [j.pose(`/tirs/${nom}`, suite)],
    ...(pid === null || (jets.length === 0 && modele !== 'tir') ? {} : { public: { table: { modele: 'swn.sol.tir', donnees: { de: pid, jets: j.publics(t.de, jets) } } } }),
  });
}

/** Why a settlement cannot be answered: it is not there any more, it is not on a character, or it was answered. */
function reponseImpossible(j: Coupe, d: { tir: string; reglement: string }): Decision | null {
  const r = j.etat.tirs[d.tir]?.regle;
  // Without a mother the answer would outlive the settlement: a name the journal does not know is refused.
  if (!r || r.cle !== d.reglement || j.c.cause === undefined) return refus('reglement_change', 'Ce règlement a changé depuis.', 'reglement');
  if (r.res !== 'applique' || r.sur === null || !estPj(j.l, r.sur)) return refus('pas_touche', 'Ce tir n\'a touché aucun personnage.', 'tir');
  return r.reaction === null ? null : refus('deja_repondu', 'Ce tir a déjà eu sa réponse.', 'reglement');
}

function decider(l: Lecture<ContexteSol>, c: Commande, hasard: Hasard): Decision {
  const j = new Coupe(l, c, hasard);
  const nom = c.sorte.slice(CLE_SOL.length + 1) as Nom;
  return (DECISIONS[nom] as (j: Coupe, d: unknown) => Decision)(j, c.donnees);
}

/** What a player may ask, for a character they hold (§ 10.3): their own dice and their own answer, never what the GM settled. */
function verifierJoueur(l: Lecture<ContexteSol>, c: Commande, tenus: readonly string[]): boolean {
  const etat = c.espace === undefined ? undefined : l.etat<EtatSol>(c.espace);
  const { pour } = c.acteur;
  if (!etat || pour === undefined || !tenus.includes(pour) || !estPj(l, pour) || !etat.lignes[pour]?.present) return false;
  const d = c.donnees as { qui?: string; plus?: number; tir?: string; toucher?: unknown; degats?: unknown };
  const t = d.tir === undefined ? undefined : etat.tirs[d.tir];
  switch (c.sorte.slice(CLE_SOL.length + 1)) {
    // Once laid, an initiative is the GM's to change: a player does not roll again until the die pleases.
    case 'initiative': return d.qui === pour && d.plus === undefined && etat.lignes[pour]!.init === null;
    case 'tir_joueur': case 'grenade_lancer': return true;
    case 'tir_completer': return t?.de === pour && t.regle === null && (d.toucher === undefined || t.toucher === null) && (d.degats === undefined || t.degats === null);
    case 'reaction': case 'sans_reaction': return t?.regle?.sur === pour;
    default: return false;
  }
}

// ───────────────────────────────────────────────────────────── what the app proposes

const MOMENTS = ['debut_combat', 'debut_de_tour', 'touche', 'allie_a_terre'] as const;
/** The triggers of an NPC that the fight has reached (§ 6.2), each once a round when it may come back. */
function declencheursDuMoment(l: Lu, etat: EtatSol, episode: string, cle: string, e: EtatPnj): string[] {
  const touche = Object.values(etat.tirs).some((t) => t.regle?.res === 'applique' && t.regle.sur === cle && t.regle.round === etat.round);
  const allie = Object.keys(etat.lignes).some((c) => {
    const x = c === cle ? undefined : pnjEnCombat(l, c);
    return x !== undefined && x.camp === e.camp && Object.values(x.membres).some((m) => m.pv === 0);
  });
  const vrai = { debut_combat: etat.round === 1, debut_de_tour: etat.courant === cle, touche, allie_a_terre: allie };
  const atteints = new Set([undefined, ...MOMENTS.filter((m) => vrai[m])]
    .flatMap((moment) => declencheursAtteints(e, { round: etat.round, ...(moment === undefined ? {} : { moment }) })));
  return [...atteints].filter((k) => e.declenches[k]?.round !== etat.round || e.declenches[k]!.episode !== episode);
}

/** What the state calls for (§ 5.1): read from the state, whatever brought it there, and never applied alone. */
function propositions(l: Lecture<ContexteSol>, espace: string): Proposition[] {
  const etat = l.etat<EtatSol>(espace);
  if (!etat) return [];
  const episode = cleEpisodeDe(espace);
  const out: Proposition[] = [];
  const proposer = (cle: string, modele: string, donnees: Record<string, unknown>, nom: Nom, d: Record<string, unknown>, plus: Partial<CommandeEnvoyee> = {}): void => {
    out.push({ cle, dit: { modele: `swn.sol.propose_${modele}`, donnees }, commande: { sorte: `${CLE_SOL}:${nom}`, forme: 1, espace, donnees: d, ...plus } });
  };
  const presents = tousDansLOrdre(l, etat);
  for (const cle of presents) {
    const pv = pjDe(l, cle)?.jeu.pv_actuels;
    if (pv === undefined) continue;
    const poses = etatsSur(etat, cle, 'a_terre');
    if (pv === 0 && poses.length === 0) proposer(`a_terre.${cle}`, 'a_terre', { qui: cle }, 'etat_poser', { sur: cle, etat: 'a_terre', fin: { round: Math.max(1, etat.round + ROUNDS_A_TERRE) } });
    if (pv > 0) for (const [nom] of poses) proposer(`releve.${nom}`, 'releve', { qui: cle }, 'etat_retirer', { etat: nom });
  }
  for (const [nom, t] of Object.entries(etat.tirs)) {
    for (const r of reactionsPour(l, t)) proposer(`reaction.${nom}.${r.cle}`, 'reaction', { qui: t.regle!.sur, nom: r.nom, effet: r.effet, prix: prixDe(r.cout), ...(r.absorbe === null ? {} : { absorbe: r.absorbe }) }, 'reaction', { tir: nom, reglement: t.regle!.cle, reaction: r.cle }, { pour: t.regle!.sur! });
  }
  for (const [nom, a] of Object.entries(etat.attentes)) {
    if (a.genre !== 'invocation') continue;
    const auteur = etat.lignes[a.de];
    const camp = l.etat<EtatPnj>(entite(a.de))?.camp ?? 'ennemi';
    // Its line has the name of what waits: two calls of the same creatures are two squads.
    if (auteur) proposer(`invoquer.${nom}`, 'invoquer', { de: a.de, nombre: a.nombre, nom: l.systeme.profils?.[a.profil]?.nom ?? a.profil }, 'invoquer', { de: a.de, attente: nom, ligne: { cle: `${segment(a.profil).slice(0, 23)}-${nom}`, profil: a.profil, nombre: a.nombre, camp, vue: auteur.vue } });
  }
  for (const cle of Object.keys(etat.lignes)) {
    const brut = estPnj(l, cle) ? l.etat<EtatPnj>(entite(cle)) : undefined;
    if (brut && membresDe(brut).length > 1) for (const m of membresDe(brut)) if (parti(l, cle, m)) proposer(`detacher.${cle}.${m}`, 'detacher', { de: cle, membre: m }, 'detacher', { de: cle, membre: m });
  }
  if (etat.phase !== 'cours') return out;
  for (const cle of presents) {
    const e = pnjEnCombat(l, cle);
    if (!e) continue;
    for (const k of declencheursDuMoment(l, etat, episode, cle, e)) proposer(`declencher.${cle}.${k}`, 'declencheur', { qui: cle, nom: e.profil.declencheurs[k]!.nom }, 'declencher', { qui: cle, declencheur: k });
    const m = etat.moral[cle];
    // A loss written by hand is noted as the turn passes; its reminder does not wait for that.
    const seuil = moralNeuf(etat, cle, e) || (m && !m.teste && seuilDeMoral(e) >= m.seuil && etat.round - m.perte_round < ROUNDS_RAPPEL_MORAL ? m.seuil : 0);
    if (seuil > 0) proposer(`moral.${cle}`, 'moral', { qui: cle, seuil }, 'test', { qui: cle, genre: 'moral' });
  }
  for (const [cle, x] of Object.entries(etat.renforts)) {
    const { entre_au_round, ...ligneX } = x;
    if (entre_au_round! <= etat.round) proposer(`renfort.${cle}`, 'renfort', { nom: x.nom ?? l.systeme.profils?.[(x.profil ?? x.pnj)!]?.nom ?? cle, round: entre_au_round }, 'composer', { ajouter: [ligneX] });
  }
  const ennemis = presents.filter((c) => pnjEnCombat(l, c)?.camp === 'ennemi');
  if (ennemis.length > 0 && !ennemis.some((c) => peutJouer(l, etat, c))) {
    out.push({ cle: 'finir', dit: { modele: 'swn.sol.propose_finir', donnees: {} }, commande: { sorte: `${MODULE_SOCLE}:episode_clore`, forme: 1, donnees: { cle: episode } } });
  }
  return out;
}

/**
 * What « put the fight back to its start » ticks (`table/socle:remettre`, marker `debut`): the fight, its squads, the named NPCs
 * who are in it. The characters are listed and NOT ticked: what they spent is theirs. The GM changes the ticks.
 */
export function espacesARemettre(l: Lu, espace: string): { espace: string; coche: boolean }[] {
  const etat = l.etat<EtatSol>(espace);
  return etat ? [{ espace, coche: true }, ...Object.keys(etat.lignes).filter((c) => l.participant(c) !== undefined).map((c) => ({ espace: entite(c), coche: !estPj(l, c) }))] : [];
}

// ───────────────────────────────────────────────────────────── the sentences

const pluriel = (n: number, un: string, plusieurs = `${un}s`): string => `${n} ${n > 1 ? plusieurs : un}`;
const VUES: Record<VueParticipant, string> = { portrait: 'montré avec son portrait', silhouette: 'montré en silhouette', cache: 'caché' };
/** What an answer costs, in words; empty when it costs nothing. */
export const prixDe = ({ effort, usage }: CoutDefense): string =>
  [effort && `${effort.n} Effort ${effort.duree === 'scene' ? 'de la scène' : 'du jour'}`, usage !== undefined && 'une fois par scène'].filter(Boolean).join(', ');
const GENRES_TEST: Record<string, string> = { moral: 'moral', competence: 'compétence', physique: 'sauvegarde physique', evasion: 'sauvegarde d’évasion', mentale: 'sauvegarde mentale' };
const numero = (m: unknown): string => (typeof m === 'string' ? ` n° ${m.slice(1)}` : '');

/** The sentences of the journal, the same on the screen and for an agent; those of the public parts too, where a name may miss. */
export function direSol(dit: Dit, noms: Noms): string {
  // What `DECISIONS` wrote, command by command; the reader of a sentence is as loose as the data it reads.
  const d = dit.donnees as Record<string, any>;
  const n = (cle: unknown, sinon = 'Quelqu’un'): string => (typeof cle === 'string' ? noms[cle] : undefined) ?? sinon;
  const qui = n(d.qui ?? d.sur);
  const passe = (): string => [
    ...(d.round === undefined ? [] : [`Round ${d.round}.`]), ...(typeof d.a === 'string' ? [`Au tour ${deNom(n(d.a, 'quelqu’un'))}.`] : []),
    ...((d.finis ?? []) as { sur: string; nom: string }[]).map((x) => `${n(x.sur)} : fin de « ${x.nom} ».`), ...((d.dissipes ?? []) as string[]).map((x) => `${x} : la fumée se dissipe.`),
    ...((d.recharges ?? []) as { nom: string; prete: boolean }[]).map((x) => `${x.nom} : ${x.prete ? 'de nouveau prête' : 'pas encore prête'}.`),
  ].join(' ');
  const avec = (texte: string): string => { const p = passe(); return p === '' ? texte : `${texte} ${p}`; };
  switch (dit.modele.slice('swn.sol.'.length)) {
    case 'compose': return avec([
      ...(d.entres.length > 0 ? [`Au combat : ${d.entres.join(', ')}.`] : []), ...(d.sortis.length > 0 ? [`Hors du combat : ${d.sortis.map((c: string) => n(c)).join(', ')}.`] : []),
    ].join(' '));
    case 'effectif': return `${qui} : ${pluriel(d.nombre, 'membre')}.`;
    case 'detache': return `${n(d.de)}${numero(d.membre)} sort de son escouade.`;
    case 'hors_escouade': return `${n(d.de)} : le n° ${String(d.membre).slice(1)} ne compte plus dans l’escouade.`;
    case 'entre': return `${qui} entre dans le combat.`;
    case 'sorti': return avec(`${qui} sort du combat.`);
    case 'vue': return `${qui} : ${VUES[d.vue as VueParticipant]}.`;
    case 'initiative': return `${qui}, initiative : ${d.total}${d.a_la_main ? ' (à la main)' : ''}.`;
    case 'departage': return `Égalité à ${d.init} : ${d.ordre.map((c: string) => n(c)).join(', puis ')}.`;
    case 'debut': return avec('Le combat commence.');
    case 'tour': return passe();
    case 'main': return `La main change. ${passe()}`;
    case 'attaque': return `${n(d.de)}, ${d.arme} : ${d.tirs > 1 ? `${d.tirs} tirs` : 'un tir'} à régler.`;
    case 'tir': case 'tir_complete': {
      const jets = (d.jets ?? []) as JetPublic[];
      const toucher = d.toucher ?? (jets.length > 0 ? jets[0]!.total : undefined);
      const mots = [...(toucher === undefined || toucher === null ? [] : [`${toucher} pour toucher${d.vingt ? ' (20 naturel)' : ''}`]), ...(d.degats === undefined ? [] : [pluriel(d.degats, 'dégât')])];
      return `${n(d.de)} tire${d.arme === undefined ? '' : ` (${d.arme})`}${mots.length === 0 ? '' : ` : ${mots.join(', ')}`}.`;
    }
    case 'rate': return `${n(d.de)}${numero(d.membre ?? d.de_membre)} : manqué${d.reaction === undefined ? '' : ` (${d.reaction})`}.`;
    case 'pare': return `${n(d.de)}${numero(d.de_membre)} : coup ${d.effet === 'annule' ? 'annulé' : 'absorbé'} (${d.reaction}).`;
    case 'touche': {
      const texte = `${n(d.de)}${numero(d.de_membre)} touche ${n(d.sur, 'quelqu’un')}${numero(d.membre)}`;
      if (d.perdu === undefined) return `${texte}${d.a_terre ? ', à terre' : ''}.`;
      return `${texte} : ${pluriel(d.degats, 'dégât')}, ${pluriel(d.perdu, 'PV perdu', 'PV perdus')}${d.absorbe ? `, ${pluriel(d.absorbe, 'absorbé')}` : ''}${d.tombe ? ', à terre' : ''}${d.reaction === undefined ? '' : ` (${d.reaction})`}.`;
    }
    case 'touche_soi': return `${n(d.de)} touche ${n(d.sur, 'votre personnage')} : ${pluriel(d.perdu, 'PV perdu', 'PV perdus')}, il en reste ${d.reste}.`;
    case 'reaction': {
      if (d.nom === undefined) return `${qui} ${d.evite ? 'évite le tir' : d.absorbe ? 'ne prend qu’une partie du coup' : 'est touché quand même'}.`;
      if (d.effet === 'annule') return `${qui}, ${d.nom} : le coup est annulé. Le tir est à régler de nouveau.`;
      if (d.effet === 'absorbe') return `${qui}, ${d.nom} : ${pluriel(d.absorbe, 'dégât absorbé', 'dégâts absorbés')}, reste ${d.degats}. Le tir est à régler de nouveau.`;
      return `${qui}, ${d.nom} : ${d.total} contre CA ${d.ca}, ${d.touche ? `touché au minimum (${pluriel(d.degats, 'dégât')})` : 'manqué'}. Le tir est à régler de nouveau.`;
    }
    case 'sans_reaction': return `${qui} ne répond pas à ce tir.`;
    case 'test': {
      const r = d.resultats as { membre?: string; total: number }[];
      return `${qui}, ${GENRES_TEST[d.genre]} : ${r.map((x) => `${x.membre === undefined ? '' : `n° ${x.membre.slice(1)} : `}${x.total}`).join(', ')}${d.seuil === undefined ? '' : ` (seuil ${d.seuil})`}.`;
    }
    case 'declencheur': return `${qui} : ${d.nom}.${d.tactique === undefined ? '' : ` ${d.tactique}`}`;
    case 'action': {
      const mots = [...(d.cibles === undefined ? [] : [pluriel(d.cibles, 'cible')]), ...(d.degats === undefined ? [] : [pluriel(d.degats, 'dégât')]), ...(d.soin === undefined ? [] : [`${d.soin} PV à rendre`]), ...(d.appeles === undefined ? [] : [`${pluriel(d.appeles, 'créature')} à faire entrer`])];
      return `${n(d.de)}, ${d.nom}${mots.length === 0 ? '' : ` : ${mots.join(', ')}`}.${(d.textes ?? []).map((t: string) => ` ${t}`).join('')}`;
    }
    case 'invoque': return `${n(d.de)} fait entrer : ${d.nom}.`;
    case 'etat_pose': return `${qui}${numero(d.membre)} : ${d.nom}${d.round === undefined ? '' : `, jusqu’au round ${d.round}`}.`;
    case 'etat_retire': return `${qui}${numero(d.membre)} : fin de « ${d.nom} ».`;
    case 'grenade_lancee': return `${n(d.de)} lance : ${d.nom}${d.total === undefined ? '' : ` (${d.total})`}.`;
    case 'grenade_vise': return `${d.nom} : ${pluriel(d.cibles, 'cible')}${d.degats === undefined ? '' : `, ${pluriel(d.degats, 'dégât')}`}${d.a_cote ? `, à côté de ${d.a_cote.metres} m (direction ${d.a_cote.direction})` : ''}.`;
    case 'grenade': {
      if (d.touches === undefined) return `${n(d.de)} lance : ${d.nom}.`;
      const t = d.touches as { qui: string; membre?: string; choix: string; perdu: number }[];
      const pris = t.map((x) => `${n(x.qui)}${numero(x.membre)} ${x.choix === 'rien' ? 'rien' : x.perdu > 0 ? `−${x.perdu} PV` : x.choix === 'sonne' ? 'sonné' : 'aucun PV'}`);
      return `${d.nom} : ${pris.length === 0 ? 'personne' : pris.join(', ')}.`;
    }
    case 'zone': return `${n(d.de)} touche ${d.touches.map((c: string) => n(c, 'quelqu’un')).join(', ')}.`;
    case 'nuage': return d.rounds === 0 ? `${d.nom} : la fumée se dissipe.` : `${d.nom} : encore ${pluriel(d.rounds, 'round')} de fumée.`;
    case 'propose_a_terre': return `${qui} est à 0 PV : le mettre à terre.`;
    case 'propose_releve': return `${qui} a de nouveau des PV : le relever.`;
    case 'propose_reaction': {
      const quoi = d.effet === 'annule' ? 'annuler ce coup' : d.effet === 'absorbe' ? `absorber une partie de ce coup (${d.absorbe})` : 'relancer ce tir';
      return `${qui} peut ${quoi} : ${d.nom}${d.prix ? ` (${d.prix})` : ''}.`;
    }
    case 'propose_invoquer': return `${n(d.de)} : faire entrer ${d.nom} (${d.nombre}).`;
    case 'propose_detacher': return `${n(d.de)} : retirer le n° ${String(d.membre).slice(1)} du compte de l’escouade.`;
    case 'propose_declencheur': return `${qui} : ${d.nom}.`;
    case 'propose_moral': return `${qui} : ${d.seuil === 2 ? 'la moitié est à terre' : 'première perte'}, tester le moral.`;
    case 'propose_renfort': return `Round ${d.round} : faire entrer ${d.nom}.`;
    case 'propose_finir': return 'Plus aucun ennemi debout : finir le combat.';
    default: return `${qui}.`;
  }
}

// ───────────────────────────────────────────────────────────── the module

/** The episode module of a fight on the ground. */
export const sol: ModuleSeance<EtatSol, ContexteSol> = {
  cle: CLE_SOL, role: 'episode', regles: 1, forme: 1,
  commandes: commandesSol,
  chemins: [],
  vide: () => VIDE,
  naitre,
  valider: (brut) => {
    const r = schemaEtatSol.safeParse(brut);
    return r.success ? { etat: r.data } : { erreur: { chemin: `/${r.error.issues[0]!.path.map(String).join('/')}`, raison: r.error.issues[0]!.message } };
  },
  migrer: (e) => e as EtatSol,
  decider,
  verifierJoueur,
  participants: (e) => Object.keys(e.lignes).filter((c) => e.lignes[c]!.present),
  vues: (e) => Object.fromEntries(Object.entries(e.lignes).map(([c, x]) => [c, x.vue])),
  vue: vueSol,
  schemaVue: schemaVueSol,
  vuePour: vuePourSol,
  publie: { ordre: { schema: schemaVueSol, lire: vueSol } },
  dire: direSol,
  propositions,
};
