import { z } from 'zod';

import type { Lecture } from '../../table/seance/contrat.js';
import { MOTIF_NOM_TIRE, schemaCleParticipant, VUES_PARTICIPANT } from '../../table/seance/entree.js';
import type { Fiche } from '../personnages/types.js';
import { pointsDeCommandement, REGLES_DE_POSTE, valeursEquipier, type ValeurDePoste, type ValeursEquipier } from './equipage-joueurs.js';
import { CLE_PJ, ficheDeSeance, type ContextePj, type EtatPj } from './pj.js';
import { MODULE_PNJ, profilEnJeu, type EtatPnj } from './pnj.js';
import { bonusParDefaut, rangDeClasse, schemaArmeResolue } from './types-combat.js';
import {
  armesEnJeu, chiffres, CAMPS_VAISSEAU, equipageEnJeu, ETATS_SYSTEME, ID_MOTEURS, nomSysteme, parEquipiers, POSTES, RANG_DETRUIT, systemesAViser, titulaire,
  type ArmeEnJeu, type CampVaisseau, type EtatVaisseau, type Poste,
} from './vaisseau.js';

/**
 * The rules of the space fight (session model § 5.4), one named function each, and the shape of its state. Pure: they read a
 * fight and its ships through `Combat` and write nothing. `espace.ts` turns them into commands, deltas and sentences.
 *
 * The hull, the engines, the systems, the armour and the crew are the ship's (`swn/vaisseau`); what belongs to a turn is here.
 */

// ---- The tables.

/** An action of a post: what it costs in command points, and what its roll must reach. */
export interface DefAction {
  poste: Poste; cout: number;
  /** `simple`: 2d6 against `difficulte`; `oppose`: against one opponent; `tous`: against each opponent; `aucun`: no roll. */
  jet: 'simple' | 'oppose' | 'tous' | 'tir' | 'aucun'; difficulte?: number;
  /** Once per turn. */
  une?: true;
  /** Its effect counts the level of the skill: at level 0 it does nothing. */
  par_niveau?: true;
}
/** The actions of the posts. */
export const ACTIONS = {
  evasives: { poste: 'passerelle', cout: 2, jet: 'simple', difficulte: 9, une: true, par_niveau: true },
  fuir: { poste: 'passerelle', cout: 4, jet: 'tous' },
  poursuivre: { poste: 'passerelle', cout: 3, jet: 'tous' },
  tir: { poste: 'artillerie', cout: 2, jet: 'tir' },
  vise: { poste: 'artillerie', cout: 3, jet: 'tir' },
  toutes: { poste: 'artillerie', cout: 3, jet: 'tir' },
  booster: { poste: 'ingenierie', cout: 2, jet: 'simple', difficulte: 8 },
  controle: { poste: 'ingenierie', cout: 3, jet: 'simple', difficulte: 7, par_niveau: true },
  reparations: { poste: 'ingenierie', cout: 3, jet: 'simple', difficulte: 8 },
  surcharge: { poste: 'comms', cout: 2, jet: 'oppose', par_niveau: true },
  contremesures: { poste: 'comms', cout: 2, jet: 'oppose', par_niveau: true },
  fantome: { poste: 'comms', cout: 2, jet: 'simple', difficulte: 9, une: true, par_niveau: true },
  soutien: { poste: 'capitaine', cout: 0, jet: 'aucun', une: true },
  tenezbon: { poste: 'capitaine', cout: 0, jet: 'aucun', une: true },
  fournaise: { poste: 'capitaine', cout: 0, jet: 'aucun' },
} as const satisfies Record<string, DefAction>;
/** The code of an action of a post. */
export type Action = keyof typeof ACTIONS;
const def = (a: Action): DefAction => ACTIONS[a];

/** The actions the command `agir` plays: a roll of a post, or `fournaise`. The shots, the support and « Tenez bon ! » have their own. */
export const ACTIONS_AGIR = ['evasives', 'fuir', 'poursuivre', 'booster', 'controle', 'reparations', 'surcharge', 'contremesures', 'fantome', 'fournaise'] as const;
/** The general actions, outside the posts: whoever plays one does nothing else in the turn. */
export const GENERALES = ['devoir', 'depasser', 'crise'] as const;
/** What a waiting roll is for: an action, a general one, or the pilot who dodges (`esquive`). */
export const ACTIONS_JET = ['evasives', 'fuir', 'poursuivre', 'booster', 'controle', 'reparations', 'surcharge', 'contremesures', 'fantome', 'depasser', 'crise', 'esquive'] as const;
/** What a waiting roll is for. */
export type ActionJet = (typeof ACTIONS_JET)[number];
/** What the difficulty of the general rolls is when nothing else is said. */
export const DIFFICULTE_DEPASSER = 9;
export const DIFFICULTE_CRISE = 10;

/** The crises, by the number of the d10. `aigue`: it strikes at the end of the round after its own when nobody dealt with it. */
export const CRISES = {
  1: { nom: 'Perte d’armure', aigue: false }, 2: { nom: 'Perte de cargaison', aigue: true }, 3: { nom: 'Équipage perdu', aigue: true },
  4: { nom: 'Blocage moteur', aigue: false }, 5: { nom: 'Fuite de carburant', aigue: true }, 6: { nom: 'Systèmes déréglés', aigue: false },
  7: { nom: 'Brèche de coque', aigue: true }, 8: { nom: 'Dommages aux systèmes', aigue: false }, 9: { nom: 'Désalignement du ciblage', aigue: false },
  10: { nom: 'VIP en danger', aigue: true },
} as const;
/** The number of a crisis. */
export type NumeroCrise = keyof typeof CRISES;
export const [CRISE_ARMURE, CRISE_EQUIPAGE, CRISE_MOTEURS, CRISE_PC, CRISE_BRECHE, CRISE_SYSTEME, CRISE_CIBLAGE] = [1, 3, 4, 6, 7, 8, 9] as const;

/** Three points of lead on every opponent in play: the ship is out of the fight. */
export const FUITE_MAX = 3;
/** What an aimed shot loses to hit, and a clumsy weapon against a fighter. */
export const MALUS_VISE = -4;
export const MALUS_PEU_MANIABLE = -4;
/** A crew no figure is known of. */
const [COMPETENCE_DEFAUT, PC_DEFAUT] = [1, 4];

// ---- The state, shape 1.

const nomTire = z.string().regex(MOTIF_NOM_TIRE);
const numeroCrise = z.int().min(1).max(10);
const schemaEffet = z.strictObject({ genre: z.enum(['evasives', 'fantome', 'booster']), ca: z.int().optional(), vitesse: z.int().optional() });
/** A crisis on a ship. `systeme`: what the crisis 8 hit, and what it was before. `tenez_bon`: accepted by « Tenez bon ! ». */
const schemaCrise = z.strictObject({
  k: numeroCrise, round: z.int().min(0), pas: z.int().min(0), tir: nomTire.nullable(), tenez_bon: z.boolean(),
  systeme: z.strictObject({ id: z.string(), avant: z.enum(ETATS_SYSTEME).nullable() }).nullable(),
});
/** A weapon of an installation, resolved, with its bonus to hit, and `esquive` when it is one to dodge: a ship has none. */
export const schemaArmeFixe = schemaArmeResolue.extend({ bonus: z.int(), esquive: z.int().optional() });

/**
 * A fighter. The first block lasts the fight; `pc` to `cap_engage` belong to ITS turn, and are laid again BY VALUE when it
 * begins: undoing an action of a turn already over therefore gives nothing back to the present one.
 *
 * - `duree`: its own turns left, 0 for no limit; `sorti`: why it is out though it still has a hull.
 * - `fuite`: its lead on each other fighter, 0 to 3. `controles`: the attempts of « contrôle des dégâts » of the whole fight.
 * - `acceptee_round`, `acceptees`: the crises accepted instead of a hit (the players one per round, a ship of the GM one per fight).
 * - `faites`: the actions done; `qui`: at which post each member acted, or which general action; `contre`: what it gains to
 *   hit each ship; `malus`: the points its NEXT turn begins without; `cap_engage`: the round whose captain has already acted.
 * - `fixe`: an installation, with its weapons; it is not a participant.
 */
export const schemaCombattant = z.strictObject({
  ordre: z.int().min(0), vue: z.enum(VUES_PARTICIPANT), init: z.int().min(0).nullable(), duree: z.int().min(0), absent_si: z.string().nullable(),
  sorti: z.enum(['duree', 'fuite', 'mj']).nullable(),
  tour_round: z.int().min(0), tour_pas: z.int().min(0), acceptee_round: z.int().min(0), acceptees: z.int().min(0), controles: z.int().min(0),
  crises: z.record(nomTire, schemaCrise), fuite: z.record(z.string(), z.int().min(0).max(FUITE_MAX)),
  pc: z.int().min(0), faites: z.array(z.string()), qui: z.record(z.string(), z.string()), soutien: z.enum(POSTES).nullable(),
  effets: z.record(nomTire, schemaEffet), contre: z.record(z.string(), z.int()), malus: z.int().min(0), cap_engage: z.int().min(0),
  fixe: z.strictObject({ nom: z.string(), camp: z.enum(CAMPS_VAISSEAU), initiative: z.int(), armes: z.array(schemaArmeFixe) }).nullable(),
});
/** A fighter. */
export type Combattant = z.infer<typeof schemaCombattant>;

/** One side of a roll on 2d6: `de` is the sum the app rolled, `dit` the total said at the table, which wins. */
const cote = { bonus: z.int(), par: z.string().nullable(), de: z.int().nullable(), dit: z.int().nullable() };
/**
 * A roll of a post. `niveau` is what its effect counts. `contre`: the one opponent; `vs`: every opponent, `ok` being those
 * it beats. `res`: `null` while it waits.
 */
export const schemaJetEspace = z.strictObject({
  action: z.enum(ACTIONS_JET), v: z.string(), pas: z.int().min(0), ...cote, niveau: z.int().min(0),
  competence: z.string().nullable(), attribut: z.string().nullable(), difficulte: z.int().nullable(),
  crise: nomTire.nullable(), tir: nomTire.nullable(),
  contre: z.strictObject({ cle: z.string(), ...cote }).nullable(), vs: z.record(z.string(), z.strictObject({ ...cote, ok: z.boolean() })).nullable(),
  res: z.enum(['fait', 'rate']).nullable(),
});
/** A roll of a post. */
export type JetEspace = z.infer<typeof schemaJetEspace>;

/** What a hit came to. `evite`: what a crisis taken in its place has spared, kept to be able to go back on it. */
const schemaReglement = z.strictObject({
  sur: z.string().nullable(), perdu: z.int().min(0), systeme: z.string().nullable(), crise: nomTire.nullable(),
  evite: z.strictObject({ perdu: z.int().min(0), systeme: z.string().nullable() }).nullable(),
});
/**
 * A shot. `bonus` never holds what depends on the target (`bonusContre`, `MALUS_PEU_MANIABLE`): both are shown beside it.
 * `toucher` and `degats` are totals; `naturel` is the face of the d20 when the app rolled it; `flak`: the second rolls,
 * kept against a fighter when they are better. A weapon to dodge has no roll to hit: `cible` and `jet` name whom it aims at
 * and the pilot's roll. `regle.sur` is `null` for a miss.
 */
export const schemaTirEspace = z.strictObject({
  v: z.string(), par: z.string().nullable(), pas: z.int().min(0), arme: schemaArmeResolue, vise: z.boolean(), systeme: z.string().nullable(),
  bonus: z.int(), bonus_degats: z.int(), toucher: z.int().nullable(), naturel: z.int().nullable(), degats: z.int().min(0).nullable(),
  flak: z.strictObject({ toucher: z.int().nullable(), degats: z.int().min(0).nullable() }).nullable(),
  cible: z.string().nullable(), jet: nomTire.nullable(), regle: schemaReglement.nullable(),
});
/** A shot. */
export type TirEspace = z.infer<typeof schemaTirEspace>;

/** The state of a space fight, shape 1. `pas` counts the turns begun; `egal` is how a tie was settled, valid while `init` is the same. */
export const schemaEtatEspace = z.strictObject({
  phase: z.enum(['preparation', 'cours']), round: z.int().min(0), pas: z.int().min(0), courant: z.string().nullable(),
  vx: z.record(z.string(), schemaCombattant),
  egal: z.record(z.string(), z.strictObject({ init: z.int(), rang: z.int().min(0) })),
  jets: z.record(nomTire, schemaJetEspace), tirs: z.record(nomTire, schemaTirEspace),
  /** The player characters of the session: those the core lets send a command here; who may act is checked on the ship. */
  joueurs: z.record(schemaCleParticipant, z.literal(true)),
  /** The lines of the element no ship could be made of, and why. */
  manques: z.record(z.string(), z.enum(['combat_introuvable', 'coque_illisible', 'participant_absent', 'deja_engage'])),
});
/** The state of a space fight. */
export type EtatEspace = z.infer<typeof schemaEtatEspace>;

// ---- What the rules read.

/** What the package hands the rules: that of the characters. The sheet of a ship is read in the session only. */
type ContexteLu = Partial<ContextePj>;

/** A fight and its ships, read. The sheet of a member is computed once. */
export class Combat {
  private readonly membres = new Map<string, { fiche: Fiche | null; valeurs: ValeursEquipier | null }>();
  constructor(readonly l: Lecture<unknown>, public e: EtatEspace) {}

  /** The ship of a fighter, `null` for an installation or a ship the session no longer has. */
  navire(cle: string): EtatVaisseau | null {
    return this.e.vx[cle]?.fixe ? null : this.l.etat<EtatVaisseau>(`entite:${cle}`) ?? null;
  }
  private lire(cle: string): { fiche: Fiche | null; valeurs: ValeursEquipier | null } {
    const deja = this.membres.get(cle);
    if (deja) return deja;
    const genre = this.l.participant(cle)?.genre;
    let lu: { fiche: Fiche | null; valeurs: ValeursEquipier | null } = { fiche: null, valeurs: null };
    if (genre === CLE_PJ && (this.l.systeme as ContexteLu | undefined)?.personnages?.catalogue?.natures) {
      const fiche = ficheDeSeance(this.l.etat<EtatPj>(`entite:${cle}`)!, this.l.systeme as ContextePj);
      if (fiche.pv) lu = { fiche, valeurs: valeursEquipier(fiche) };
    } else if (genre === MODULE_PNJ) lu = { fiche: null, valeurs: valeursPnj(this.l.etat<EtatPnj>(`entite:${cle}`)!) };
    this.membres.set(cle, lu);
    return lu;
  }
  /** What a member is worth aboard; `null` when their sheet cannot be computed: every bonus is then 0, for the GM to set. */
  membre(cle: string | null): ValeursEquipier | null { return cle === null ? null : this.lire(cle).valeurs; }
  fiche(cle: string | null): Fiche | null { return cle === null ? null : this.lire(cle).fiche; }
}

/** An NPC aboard the players' ship: its one figure of skill at every post, its attack at the guns. */
function valeursPnj(etat: EtatPnj): ValeursEquipier {
  const { attaque, competence } = profilEnJeu(etat);
  const poste = (p: Poste): ValeurDePoste => ({ competence: REGLES_DE_POSTE[p].competences[0], niveau: competence, attribut: '', test: competence ?? 0 });
  return { toucher: attaque, degats: 0, initiative: 0, postes: Object.fromEntries(POSTES.map((p) => [p, poste(p)])) as Record<Poste, ValeurDePoste> };
}

// ---- Who is who.

export const estInstallation = (m: Combat, cle: string): boolean => m.e.vx[cle]?.fixe != null;
export const campDe = (m: Combat, cle: string): CampVaisseau => m.e.vx[cle]?.fixe?.camp ?? m.navire(cle)?.camp ?? 'neutre';
export const aNous = (m: Combat, cle: string): boolean => campDe(m, cle) === 'joueurs';
/** Whether its members act post by post and throw their own dice. Any other crew is one, set as a whole, and the app rolls for it. */
export const meneParJoueurs = (m: Combat, cle: string): boolean => { const n = m.navire(cle); return n !== null && n.camp === 'joueurs' && parEquipiers(n); };
export const estChasseur = (m: Combat, cle: string): boolean => m.navire(cle)?.combat.classe === 'chasseur';
/** Out of play: no hull point left, or gone. */
export const horsJeu = (m: Combat, cle: string): boolean => {
  const x = m.e.vx[cle];
  return x === undefined || x.sorti !== null || (x.fixe === null && (m.navire(cle)?.coque.pv ?? 0) <= 0);
};
/** Who holds a post; `null` for a crew set as a whole. */
export const auPoste = (m: Combat, cle: string, poste: Poste): string | null => { const n = m.navire(cle); return n === null || !meneParJoueurs(m, cle) ? null : titulaire(n, poste); };

// ---- The order.

/** The rank a tie was settled at, as long as the initiative it was settled for is still the one. */
const rangDepartage = (e: EtatEspace, cle: string): number => { const g = e.egal[cle]; return g !== undefined && g.init === e.vx[cle]?.init ? g.rang : 999; };
/** The order of the whole fight, those out of play included: initiative, the players first at a tie, how the tie was settled, arrival. */
export function ordre(m: Combat): string[] {
  const { vx } = m.e;
  return Object.keys(vx).sort((a, b) => (vx[b]!.init ?? 0) - (vx[a]!.init ?? 0) || Number(aNous(m, b)) - Number(aNous(m, a))
    || rangDepartage(m.e, a) - rangDepartage(m.e, b) || vx[a]!.ordre - vx[b]!.ordre || (a < b ? -1 : 1));
}
/** Those still in play, in order. */
export const enJeu = (m: Combat): string[] => ordre(m).filter((cle) => !horsJeu(m, cle));
/** The next to play after the present one, and whether that begins a new round; `null` when nobody is left. */
export function prochain(m: Combat, hors: (cle: string) => boolean = (cle) => horsJeu(m, cle)): { cle: string; tour: boolean } | null {
  const tous = ordre(m);
  const i = tous.indexOf(m.e.courant ?? '');
  for (let k = 1; k <= tous.length; k += 1) {
    const j = (i + k) % tous.length;
    if (!hors(tous[j]!)) return { cle: tous[j]!, tour: j <= i };
  }
  return null;
}
/** What is added to 1d8: the best of INT and DEX of the pilot, or the initiative of the crew. */
export function bonusInitiative(m: Combat, cle: string): number {
  const fixe = m.e.vx[cle]?.fixe;
  if (fixe) return fixe.initiative;
  const n = m.navire(cle);
  return n === null ? 0 : chiffres(n).initiative ?? m.membre(auPoste(m, cle, 'passerelle'))?.initiative ?? 0;
}
/** The initiative a d8 gives: never under 1. */
export const initiative = (de: number, bonus: number): number => Math.max(1, de + bonus);

// ---- The figures of the moment.

/** What the effects of its turn add to the AC or to the speed of a ship. */
export const effetsSur = (x: Combattant, quoi: 'ca' | 'vitesse'): number => Object.values(x.effets).reduce((s, f) => s + (f[quoi] ?? 0), 0);
/** The AC of a ship now; `null` for an installation. */
export const ca = (m: Combat, cle: string): number | null => { const n = m.navire(cle); return n === null ? null : chiffres(n).ca + effetsSur(m.e.vx[cle]!, 'ca'); };
export const vitesse = (m: Combat, cle: string): number => { const n = m.navire(cle); return n === null ? 0 : (chiffres(n).vitesse ?? 0) + effetsSur(m.e.vx[cle]!, 'vitesse'); };
export const aCrise = (x: Combattant, k: number): number => Object.values(x.crises).filter((c) => c.k === k).length;
/** The armour of a ship now: halved, rounded down, by each « Perte d'armure ». */
export const armure = (m: Combat, cle: string): number => {
  let n = m.navire(cle) === null ? 0 : chiffres(m.navire(cle)!).armure;
  for (let i = aCrise(m.e.vx[cle]!, CRISE_ARMURE); i > 0; i -= 1) n = Math.floor(n / 2);
  return n;
};
/** What a level of « contrôle des dégâts » repairs: 2, 3, 4 or 6 by the class. */
export const reparationParNiveau = (n: EtatVaisseau): number => [2, 3, 4, 6][rangDeClasse(n.combat.classe) - 1]!;

/** The command points of a turn, before what weighs on them. */
export function pcDeBase(m: Combat, cle: string): number {
  const n = m.navire(cle);
  if (n === null) return 0;
  return chiffres(n).pc ?? (meneParJoueurs(m, cle) ? pointsDeCommandement(equipageEnJeu(n).map(({ postes, capitaine_stellaire: s }) => ({ postes, capitaine_stellaire: s ?? undefined }))) : PC_DEFAUT);
}
/** The command points a turn begins with: 2 less for each « Systèmes déréglés », and what an overload took. */
export const pcDepart = (m: Combat, cle: string): number => { const x = m.e.vx[cle]!; return Math.max(0, pcDeBase(m, cle) - 2 * aCrise(x, CRISE_PC) - x.malus); };

/** The skill of a crew set as a whole. */
export const competenceEquipage = (m: Combat, cle: string): number => { const n = m.navire(cle); return (n === null ? null : chiffres(n).competence) ?? COMPETENCE_DEFAUT; };

/** What one side adds to its 2d6, and the level its effect counts. `connu`: the figures come from a sheet. */
export interface Valeur { bonus: number; niveau: number; connu: boolean; par: string | null }
/** What a ship is worth at a post: its holder, or `par` when somebody named acts; the crew as a whole; 0 when nobody is there. */
export function valeurAuPoste(m: Combat, cle: string, poste: Poste, par: string | null = auPoste(m, cle, poste)): Valeur {
  if (!meneParJoueurs(m, cle)) { const c = competenceEquipage(m, cle); return { bonus: c, niveau: Math.max(0, c), connu: false, par: null }; }
  const v = m.membre(par)?.postes[poste];
  return { bonus: v?.test ?? 0, niveau: Math.max(0, v?.niveau ?? 0), connu: v !== undefined, par };
}
/** To flee or to pursue, the speed counts on both sides. */
export const valeurDAction = (m: Combat, cle: string, action: ActionJet, par?: string | null): Valeur => {
  const v = valeurAuPoste(m, cle, action === 'esquive' ? 'passerelle' : ACTIONS[action as Action].poste, par);
  return action === 'fuir' || action === 'poursuivre' ? { ...v, bonus: v.bonus + vitesse(m, cle) } : v;
};

/**
 * What a character adds to a general action: the skill named, else the best they have; the attribute named, else the one the
 * catalogue gives the skill, else that of the post, else their best. A psychic discipline is never one. Without a sheet, everything is 0 and the GM sets it.
 */
export function valeurLibre(m: Combat, par: string | null, demande: { competence?: string | undefined; attribut?: string | undefined }):
(Valeur & { competence: string | null; attribut: string | null }) | { inconnu: 'competence' | 'attribut' } {
  const fiche = m.fiche(par);
  if (fiche === null) return { bonus: m.membre(par)?.postes.capitaine.test ?? 0, niveau: Math.max(0, m.membre(par)?.postes.capitaine.niveau ?? 0), connu: false, par, competence: demande.competence ?? null, attribut: demande.attribut ?? null };
  const mods = (fiche.mods ?? {}) as Record<string, number>;
  const mod = (a: string): number => (mods[a] ?? 0) + (Number(fiche.malus_tests?.[a]) || 0);
  const meilleur = (l: readonly string[]): string => l.reduce((a, b) => ((mods[b] ?? 0) > (mods[a] ?? 0) ? b : a));
  if (demande.attribut !== undefined && mods[demande.attribut] === undefined) return { inconnu: 'attribut' };
  type Connue = { cle: string; niveau?: number | null; attribut?: string | null; psychique?: boolean };
  const connues = ((Array.isArray(fiche.competences) ? fiche.competences : []) as Connue[]).filter((c) => !c.psychique);
  const usuel = (c: Connue): string => demande.attribut ?? (c.attribut != null && mods[c.attribut] !== undefined ? c.attribut : undefined)
    ?? meilleur(Object.values(REGLES_DE_POSTE).find((r) => r.competences.includes(c.cle))?.attributs ?? Object.keys(mods));
  const lue = (c: Connue) => { const { cle } = c; const niveau = typeof c.niveau === 'number' ? c.niveau : null; const attribut = usuel(c); return { bonus: (niveau ?? -1) + mod(attribut), niveau: Math.max(0, niveau ?? 0), connu: true, par, competence: cle, attribut }; };
  if (demande.competence !== undefined) {
    const c = connues.find((x) => x.cle === demande.competence);
    return c === undefined ? { inconnu: 'competence' } : lue(c);
  }
  return connues.flatMap((c) => (typeof c.niveau === 'number' ? [lue(c)] : [])).sort((a, b) => b.bonus - a.bonus || b.niveau - a.niveau || (a.competence < b.competence ? -1 : 1))[0]
    ?? { bonus: -1, niveau: 0, connu: true, par, competence: null, attribut: null };
}

// ---- What may be done.

/** What an action costs now: 2 less at the post the captain supports. */
export const cout = (x: Combattant, action: Action): number => Math.max(0, def(action).cout - (x.soutien === def(action).poste ? 2 : 0));
/** The difficulty of a roll: each attempt of « contrôle des dégâts » makes the next one harder. */
export const difficulte = (x: Combattant, action: Action): number | null => { const d = def(action).difficulte; return d === undefined ? null : d + (action === 'controle' ? x.controles : 0); };
/** A weapon in a fight. `esquive`: the difficulty of a weapon to dodge, which only an installation has. */
export interface ArmeAuCombat extends ArmeEnJeu { esquive?: number }
/** The weapons a fighter has, those set aside left out. */
export function armesDe(m: Combat, cle: string): ArmeAuCombat[] {
  const fixe = m.e.vx[cle]?.fixe;
  if (fixe) return fixe.armes.map((a) => ({ ...a, etat: 'sain', gardee: true, posee: false, changee: false }));
  const n = m.navire(cle);
  return n === null ? [] : armesEnJeu(n).filter((a) => a.gardee);
}
/** The systems « réparations d'urgence » may put right: what is disabled, engines below their best; nothing that is destroyed. */
export const reparables = (n: EtatVaisseau): string[] => [
  ...Object.entries(n.systemes).filter(([id, s]) => s.etat === 'desactive' && !Object.hasOwn(n.armes_otees, id)).map(([id]) => id),
  ...(n.moteurs !== null && n.moteurs.rang > RANG_DETRUIT && n.moteurs.rang < n.derive.rang_max! ? [ID_MOTEURS] : []),
];

/** The opponents of a ship: the enemies against all the others. Nobody flees an installation. */
export const adversaires = (m: Combat, cle: string): string[] => {
  const ennemi = campDe(m, cle) === 'ennemi';
  return ordre(m).filter((x) => x !== cle && !estInstallation(m, x) && !horsJeu(m, x) && (campDe(m, x) === 'ennemi') !== ennemi);
};
export const fuite = (m: Combat, a: string, b: string): number => m.e.vx[a]?.fuite[b] ?? 0;
/** Whom one roll is made against: to flee, each opponent not yet shaken off; to pursue, each that has a lead on this ship. */
export const contreTous = (m: Combat, cle: string, action: 'fuir' | 'poursuivre'): string[] =>
  adversaires(m, cle).filter((x) => (action === 'fuir' ? fuite(m, cle, x) < FUITE_MAX : fuite(m, x, cle) > 0));
/** Whether a ship has shaken off EVERY opponent in play: three points on one of them only are not enough. */
export const aSeme = (m: Combat, cle: string): boolean => { const l = adversaires(m, cle); return l.length > 0 && l.every((x) => fuite(m, cle, x) >= FUITE_MAX); };

/** Why something cannot be done: a code, and what the GM reads. */
export interface Raison { code: string; raison: string }
const non = (code: string, raison: string): Raison => ({ code, raison });
/** Why « Tenez bon ! », or any action of a captain, cannot be: nobody is captain, or the captain acted elsewhere in this turn. */
export function refusCapitaine(m: Combat, cle: string): Raison | null {
  if (!meneParJoueurs(m, cle)) return non('sans_capitaine', 'L’équipage de ce vaisseau n’a pas d’action de capitaine.');
  const cap = auPoste(m, cle, 'capitaine');
  if (cap === null) return non('sans_capitaine', 'Personne n’est au poste de capitaine.');
  const ou = m.e.vx[cle]!.qui[cap];
  return ou !== undefined && ou !== 'capitaine' && m.e.vx[cle]!.tour_round === m.e.round ? non('deja_ailleurs', 'Le capitaine a déjà agi ailleurs ce tour-ci.') : null;
}
/** Why an action cannot be done, the most useful reason first; `null` when it can. */
export function refusAction(m: Combat, cle: string, action: Action): Raison | null {
  const x = m.e.vx[cle]!;
  const { poste } = def(action);
  const prix = cout(x, action);
  if (poste === 'passerelle') {
    const n = m.navire(cle);
    if (n === null || n.moteurs === null) return non('sans_moteurs', 'Il n’a pas de moteurs.');
    if (n.moteurs.rang <= RANG_DETRUIT) return non('moteurs_detruits', 'Ses moteurs sont détruits.');
    if (aCrise(x, CRISE_MOTEURS) > 0) return non('blocage_moteur', 'Ses moteurs sont bloqués par une crise.');
  }
  if (poste === 'artillerie') {
    const armes = armesDe(m, cle);
    if (armes.length === 0) return non('sans_arme', 'Il n’a pas d’arme.');
    if (aCrise(x, CRISE_CIBLAGE) > 0) return non('ciblage_desaligne', 'Son ciblage est désaligné : aucune arme ne tire.');
    if (!armes.some((a) => a.etat === 'sain')) return non('armes_hors_service', 'Aucune de ses armes n’est en état.');
  }
  if (x.fixe !== null && poste !== 'artillerie') return non('installation', 'Une installation ne fait que tirer.');
  if (def(action).une && x.faites.includes(action)) return non('deja_fait', 'C’est déjà fait ce round.');
  if ((action === 'fuir' || action === 'poursuivre') && contreTous(m, cle, action).length === 0) {
    return action === 'fuir' ? non('sans_poursuivant', 'Il n’a aucun poursuivant.') : non('personne_ne_fuit', 'Personne ne le fuit.');
  }
  if (poste === 'capitaine') { const r = refusCapitaine(m, cle); if (r) return r; }
  return prix > x.pc && x.fixe === null ? non('pc_insuffisants', `Il manque ${prix - x.pc} PC.`) : null;
}
/** An action whose effect counts the level does nothing at level 0 or without the skill: closed, once the sheet says so. */
export const sansEffet = (v: Valeur, action: Action): boolean => def(action).par_niveau === true && v.connu && v.niveau < 1;
/** Why somebody cannot act there: a member acts at ONE post in a turn, and a general action takes the whole of it. */
export function refusMembre(x: Combattant, par: string | null, a: string): Raison | null {
  const deja = par === null ? undefined : x.qui[par];
  if (deja === undefined || (deja === a && (POSTES as readonly string[]).includes(a))) return null;
  return non('deja_agi', 'Ce membre d’équipage a déjà agi ce tour-ci.');
}

// ---- The rolls.

/** The total of one side: said at the table, else rolled; `null` while it is missing. */
export const totalDe = (c: { bonus: number; de: number | null; dit: number | null }): number | null => c.dit ?? (c.de === null ? null : c.de + c.bonus);
/** Whom a roll against all beats: strictly; a tie is the GM's. */
export const batTous = (j: JetEspace): Record<string, boolean> => {
  const t = totalDe(j);
  return Object.fromEntries(Object.entries(j.vs ?? {}).map(([k, c]) => { const u = totalDe(c); return [k, t !== null && u !== null && t > u]; }));
};
/** What the app concludes of a roll, or why it stops and hands over to the GM. */
export type Conclusion = { res: 'fait' | 'rate'; systeme?: string } | { attend: 'total' | 'contre' | 'mj' | 'egalite' | 'systeme' };
/**
 * Whether a roll concludes by itself. It stops: while a total is missing; at a tie; for a roll of the players against all,
 * which the GM validates; when several systems could be repaired. Repairs with nothing to repair are done, with no effect.
 */
export function conclure(m: Combat, j: JetEspace): Conclusion {
  const t = totalDe(j);
  if (t === null) return { attend: 'total' };
  if (j.vs !== null) {
    const autres = Object.values(j.vs).map(totalDe);
    if (autres.includes(null)) return { attend: 'total' };
    if (meneParJoueurs(m, j.v)) return { attend: 'mj' };
    return autres.includes(t) ? { attend: 'egalite' } : { res: 'fait' };
  }
  if (j.difficulte === null) {
    if (j.contre === null) return { attend: 'contre' };
    const u = totalDe(j.contre);
    if (u === null) return { attend: 'total' };
    return u === t ? { attend: 'egalite' } : { res: t > u ? 'fait' : 'rate' };
  }
  if (t < j.difficulte) return { res: 'rate' };
  if (j.action !== 'reparations') return { res: 'fait' };
  const n = m.navire(j.v);
  const l = n === null ? [] : reparables(n);
  return l.length > 1 ? { attend: 'systeme' } : { res: 'fait', ...(l[0] === undefined ? {} : { systeme: l[0] }) };
}

// ---- The shots.

/**
 * What a hit takes: an aimed one is halved, ROUNDED UP, before the armour; what the weapon pierces comes off the armour, and
 * never adds to the hit.
 */
export const degats = (brut: number, perforant: number, armureCible: number, vise: boolean): number =>
  Math.max(0, (vise ? Math.ceil(brut / 2) : brut) - Math.max(0, armureCible - perforant));
const plus = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.max(a, b));
/** The gross damage of a shot against a target: against a fighter, a flak weapon keeps the better of its two rolls. */
export const brutContre = (m: Combat, t: TirEspace, cible: string): number | null => (t.flak !== null && estChasseur(m, cible) ? plus(t.degats, t.flak.degats) : t.degats);
/** What a shot would take from a target; an installation takes nothing the app could count. `null`: the damage is not known. */
export const prendrait = (m: Combat, t: TirEspace, cible: string): number | null => {
  const brut = brutContre(m, t, cible);
  return brut === null ? null : estInstallation(m, cible) ? 0 : degats(brut, t.arme.perforant, armure(m, cible), t.vise);
};
/** What the target alone changes to the roll to hit, SHOWN beside it and never counted in it. */
export const bonusContre = (m: Combat, t: TirEspace, cible: string): number =>
  (m.e.vx[t.v]?.contre[cible] ?? 0) + (t.arme.traits.includes('peu_maniable') && estChasseur(m, cible) ? MALUS_PEU_MANIABLE : 0);
/** The total to hit against a target, everything counted: what the GM compares with the AC. The app never judges it. */
export const toucherContre = (m: Combat, t: TirEspace, cible: string): number | null => {
  const total = t.flak !== null && estChasseur(m, cible) ? plus(t.toucher, t.flak.toucher) : t.toucher;
  return total === null ? null : total + bonusContre(m, t, cible);
};
/** To hit and to damage, by who fires: a member's own figures, a weapon's, or the skill of the crew + 2. */
export const bonusDeTir = (m: Combat, cle: string, arme: ArmeEnJeu, par: string | null): { toucher: number; degats: number } => {
  if (!meneParJoueurs(m, cle)) return { toucher: arme.bonus ?? bonusParDefaut(competenceEquipage(m, cle)), degats: 0 };
  const v = m.membre(par);
  return { toucher: arme.bonus ?? v?.toucher ?? 0, degats: v?.degats ?? 0 };
};
/** The systems an aimed shot may choose. */
export const visables = (m: Combat, cle: string): string[] => { const n = m.navire(cle); return n === null ? [] : systemesAViser(n); };
/** The name of a system of a ship. */
export const direSysteme = (m: Combat, cle: string, id: string): string => { const n = m.navire(cle); return n === null ? id : nomSysteme(n, id); };

// ---- The crises.

/** The crises that strike when the round `round` begins: the acute ones of two rounds ago. */
export const crisesEchues = (x: Combattant, round: number): string[] =>
  Object.entries(x.crises).filter(([, c]) => CRISES[c.k as NumeroCrise].aigue && c.round + 1 < round).map(([id]) => id);
/** How many d10 a breach deals, by the class. */
export const desDeBreche = (n: EtatVaisseau): number => rangDeClasse(n.combat.classe);
/** Why no crisis can be taken instead of a hit: one per round for the players, one per fight for a ship of the GM. */
export function refusCrise(m: Combat, cle: string): Raison | null {
  const x = m.e.vx[cle]!;
  if (aNous(m, cle)) return x.acceptee_round === m.e.round ? non('crise_deja_acceptee', 'Ce vaisseau a déjà accepté une crise ce round.') : null;
  return x.acceptees >= 1 ? non('crise_deja_acceptee', 'Ce vaisseau a déjà accepté une crise dans ce combat.') : null;
}
/** Why « Tenez bon ! » cannot be said now. It does not count in the limit above. */
export const refusTenezBon = (m: Combat, cle: string): Raison | null =>
  refusCapitaine(m, cle) ?? (tenuBon(m.e.vx[cle]!, m.e.round) ? non('deja_fait', 'C’est déjà fait ce round.') : null);
/** Said in this very round: in its own turn, or before it (`cap_engage`). What the last turn did does not count any more. */
const tenuBon = (x: Combattant, round: number): boolean => (x.tour_round === round ? x.faites.includes('tenezbon') : x.cap_engage === round);
