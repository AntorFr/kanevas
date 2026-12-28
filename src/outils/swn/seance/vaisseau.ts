import { z } from 'zod';

import {
  refParticipant, type CheminOuvert, type ChoixReport, type Commande, type Decision, type DefCommande, type DefDurable, type EntreeDecidee,
  type Hasard, type Lecture, type LigneReport, type ModuleSeance, type Noms,
} from '../../table/seance/contrat.js';
import type { Borne, Ecart } from '../../table/seance/ecarts.js';
import { schemaCleParticipant, type Dit, type Durable, type Mesure, type PartLue } from '../../table/seance/entree.js';
import {
  bonusParDefaut, schemaAjustementsCombat, schemaArmeResolue, schemaCombatResolu,
  type AjustementsCombat, type ArmeResolue, type CombatResolu,
} from './types-combat.js';

/**
 * A ship in the session (session model § 4.1, § 5.4, § 6.6): the entity module `swn/vaisseau`. One hull, one place: its card,
 * the notes and the space fight read and write THIS document. The race keeps its own copies and never comes here.
 *
 * The combat sheet is frozen at the start (`combat`), already resolved: this file computes no design. Three layers give the
 * figures in play, the last one that speaks wins: the sheet, what the encounter adjusts (`ajustements`), what the GM sets at the
 * table (`reglages`, `armes_posees`). Play never writes in the frozen sheet, so « as at the start » is always possible. A ship
 * has ONE set of figures: what the GM changes of them at the table is proposed at the report, to carry on its sheet.
 *
 * What belongs to a turn (command points left, actions done, crises, effects) is in the episode, not here.
 */

/** The key of this session module, and of the kind of participant it owns. */
export const MODULE_VAISSEAU = 'swn/vaisseau';
/** The kind of the player characters: one of them aboard makes the ship the players'. */
const GENRE_PJ = 'swn/pj';
/** Version of these rules, written in every entry, and shape of the state. */
const REGLES = 1;
const FORME = 1;

/** The posts of a ship. The same codes as the rules of the posts. */
export const POSTES = ['passerelle', 'artillerie', 'ingenierie', 'comms', 'capitaine'] as const;
/** The code of a post. */
export const schemaPoste = z.enum(POSTES);
/** A post of a ship. */
export type Poste = (typeof POSTES)[number];
const LIBELLES_POSTE: Record<Poste, string> = { passerelle: 'passerelle', artillerie: 'artillerie', ingenierie: 'ingénierie', comms: 'comms', capitaine: 'capitaine' };

/** The side of a ship. `joueurs`: the players fly it. */
export const CAMPS_VAISSEAU = ['joueurs', 'allie', 'ennemi', 'neutre'] as const;
/** The side of a ship. */
export type CampVaisseau = (typeof CAMPS_VAISSEAU)[number];
const LIBELLES_CAMP: Record<CampVaisseau, string> = { joueurs: 'aux joueurs', allie: 'allié', ennemi: 'ennemi', neutre: 'neutre' };

/** The state of a system or of a weapon. The engines have a rating instead (`moteurs.rang`). */
export const ETATS_SYSTEME = ['sain', 'desactive', 'detruit'] as const;
/** The state of a system or of a weapon. */
export type EtatSysteme = (typeof ETATS_SYSTEME)[number];
const LIBELLES_ETAT: Record<EtatSysteme, string> = { sain: 'en état', desactive: 'désactivé', detruit: 'détruit' };

/** The id the engines answer to among the systems: no weapon nor system takes it. */
export const ID_MOTEURS = 'moteurs';
/** The rating of engines that are destroyed; 0 is « disabled ». */
export const RANG_DETRUIT = -1;

/** The bounds of the hull: every `nombre` delta on `/coque/pv` carries them. */
export const BORNES_COQUE: [Borne, Borne] = [0, { chemin: '/derive/pv_max' }];
/** The bounds of the engines: every `nombre` delta on `/moteurs/rang` carries them. */
export const BORNES_MOTEURS: [Borne, Borne] = [RANG_DETRUIT, { chemin: '/derive/rang_max' }];

/**
 * The measures this module writes, for the declaration of the tool. The state of the hull is their sum: `rendue` minus
 * `perdue` plus `reglee`, which is signed and counts the points a maximum set by hand has cut.
 */
export const MESURES_VAISSEAU = [
  { nom: 'swn.vaisseau.coque_perdue', libelle: 'Coque perdue', unite: 'PV' },
  { nom: 'swn.vaisseau.coque_rendue', libelle: 'Coque rendue', unite: 'PV' },
  { nom: 'swn.vaisseau.coque_reglee', libelle: 'Coque réglée à la main', unite: 'PV' },
];

// ---- The state.

const nomCourt = z.string().min(1).max(200);
const bonusParArme = z.record(z.string().min(1).max(64), z.int());

/** Where the ship comes from: the combat sheet of the catalogue, the lore sheet it is tied to, and the versions read. */
export const schemaSourceVaisseau = z.strictObject({
  outil: z.literal('swn/seance'),
  /** Key of the combat sheet. */
  cle: z.string().min(1).max(200),
  /** Key and id of the lore sheet, which carries the durable state; `null`: nothing durable to compare with. */
  fiche: z.string().min(1).max(200).nullable(),
  id: z.int().nullable(),
  /** Version of the catalogue element that was frozen. */
  version: z.int(),
  /** Version of the durable state read at the start; `null` when there was none (an intact ship). */
  version_etat: z.int().nullable(),
});
/** Where a ship comes from. */
export type SourceVaisseau = z.infer<typeof schemaSourceVaisseau>;

/** What the encounter adjusts, kept apart from the sheet: `equipiers` has become the crew and is not here. */
const schemaCoucheRencontre = z.strictObject({
  pc: z.int().min(0).optional(), competence: z.int().optional(), initiative: z.int().optional(),
  bonus: bonusParArme,
});
/** What the GM set at the table; an absent field is the one of the layers below. */
const schemaReglages = z.strictObject({
  ca: z.int().optional(), vitesse: z.int().optional(), armure: z.int().min(0).optional(),
  pc: z.int().min(0).optional(), competence: z.int().optional(), initiative: z.int().optional(), bonus: bonusParArme,
});
const schemaArmePosee = schemaArmeResolue.omit({ id: true }).extend({ bonus: z.int().optional(), ordre: z.int().min(0) });
/** A weapon the GM laid on the ship at the table; under the id of a weapon of the sheet, that weapon as he changed it. */
export type ArmePosee = z.infer<typeof schemaArmePosee>;

/** The state of a ship in the session, shape 1. */
export const schemaEtatVaisseau = z.strictObject({
  source: schemaSourceVaisseau.nullable(),
  nom: nomCourt,
  camp: z.enum(CAMPS_VAISSEAU),
  /** The side it takes back when no player character is left aboard. */
  camp_vide: z.enum(CAMPS_VAISSEAU),
  /** The resolved combat sheet, frozen: only a refresh lays another one. */
  combat: schemaCombatResolu,
  ajustements: schemaCoucheRencontre,
  reglages: schemaReglages,
  /** The figures the fold reads as bounds. */
  derive: z.strictObject({ pv_max: z.int().min(1), rang_max: z.int().min(1).nullable() }),
  coque: z.strictObject({ pv: z.int().min(0) }),
  /** `null`: it has no engine (a station). */
  moteurs: z.strictObject({ rang: z.int().min(RANG_DETRUIT) }).nullable(),
  /** The weapons and the other systems, by the id the sheet gives them; never by their name. */
  systemes: z.record(z.string().min(1), z.strictObject({ etat: z.enum(ETATS_SYSTEME) })),
  armes_posees: z.record(z.string().min(1), schemaArmePosee),
  /** The weapons set aside for now, of the sheet or laid at the table. */
  armes_otees: z.record(z.string().min(1), z.literal(true)),
  equipage: z.strictObject({
    a_bord: z.record(schemaCleParticipant, z.strictObject({ capitaine_stellaire: z.boolean().nullable() })),
    postes: z.partialRecord(schemaPoste, schemaCleParticipant),
  }),
  /** The two markers of each reportable field (§ 4.5), by its path. */
  reperes: z.record(z.string(), z.strictObject({ seance: z.unknown(), fiche: z.unknown() })),
});
/** The state of a ship in the session. */
export type EtatVaisseau = z.infer<typeof schemaEtatVaisseau>;

// ---- The durable state.

/** The shape of the durable state (the column `forme` of its table). */
export const FORME_DURABLE = 1;
/**
 * What a ship keeps from one session to the next. Everything at `null` or empty: intact, whatever
 * its sheet becomes. Only what differs is written, so a hull that grows does not leave a ship wounded.
 */
export const schemaDurableVaisseau = z.strictObject({
  pv: z.int().min(0).nullable(),
  moteurs: z.int().min(RANG_DETRUIT).nullable(),
  systemes: z.record(z.string().min(1).max(200), z.enum(['desactive', 'detruit'])),
});
/** The durable state of a ship. */
export type DurableVaisseau = z.infer<typeof schemaDurableVaisseau>;
/** An intact ship: what the absence of a row means. */
export const DURABLE_INTACT: DurableVaisseau = { pv: null, moteurs: null, systemes: {} };

// ---- The start.

/** What the tool hands to bring a ship in (§ 4.2): its sheet already resolved, its durable state, what the encounter adjusts. */
export const schemaAmorceVaisseau = z.strictObject({
  nom: nomCourt,
  /** Absent: `joueurs` for a sheet whose crew is the players', or when the encounter seats someone aboard; else `ennemi`. */
  camp: z.enum(CAMPS_VAISSEAU).optional(),
  combat: schemaCombatResolu,
  source: schemaSourceVaisseau.nullable(),
  etat: schemaDurableVaisseau.nullable().optional(),
  ajustements: schemaAjustementsCombat.optional(),
});
/** The start of a ship. */
export type AmorceVaisseau = z.infer<typeof schemaAmorceVaisseau>;

const possede = (o: object, cle: string): boolean => Object.hasOwn(o, cle);
/** A key as a segment of a path. */
const seg = (cle: string): string => cle.replace(/~/g, '~0').replace(/\//g, '~1');
const cheminSysteme = (id: string): string => `/systemes/${seg(id)}/etat`;
const cheminRepere = (chemin: string): string => `/reperes/${seg(chemin)}`;
/** The best rating of the engines; `null` when it has none. A hull typed in has no rating: 1. */
const rangMax = (c: CombatResolu): number | null => (c.vitesse === null ? null : Math.max(1, c.rang_moteur ?? 1));
const borner = (n: number, bas: number, haut: number): number => Math.min(haut, Math.max(bas, n));
const idsSystemes = (c: CombatResolu): string[] => [...c.armes, ...c.systemes].map((s) => s.id);

/** The crew the encounter seats: the first to hold a post keeps it, and a post this version does not know is left out. */
function equipageDepart(equipiers: AjustementsCombat['equipiers']): EtatVaisseau['equipage'] {
  const out: EtatVaisseau['equipage'] = { a_bord: {}, postes: {} };
  for (const e of equipiers ?? []) {
    out.a_bord[e.participant] = { capitaine_stellaire: e.capitaine_stellaire ?? null };
    for (const p of e.postes) if ((POSTES as readonly string[]).includes(p)) out.postes[p as Poste] ??= e.participant;
  }
  return out;
}

/** The state a start gives. A start that is not one gives a document its own check refuses: `vide` cannot refuse. */
function vide(brut: unknown): EtatVaisseau {
  const lue = schemaAmorceVaisseau.safeParse(brut);
  if (!lue.success) return { amorce_invalide: lue.error.issues[0]!.message } as unknown as EtatVaisseau;
  const { nom, combat, source, ajustements = {}, etat: durable } = lue.data;
  const { equipiers, bonus = {}, ...couche } = ajustements;
  const equipage = equipageDepart(equipiers);
  const camp = lue.data.camp ?? (combat.equipage.genre === 'joueurs' || Object.keys(equipage.a_bord).length > 0 ? 'joueurs' : 'ennemi');
  const rang_max = rangMax(combat);
  const lu = lireDurable(combat, durable ?? null);
  const etat: EtatVaisseau = {
    source, nom, camp,
    camp_vide: camp === 'joueurs' && combat.equipage.genre === 'pnj' ? 'ennemi' : camp,
    combat, ajustements: { ...couche, bonus }, reglages: { bonus: {} },
    derive: { pv_max: combat.pv, rang_max },
    coque: { pv: lu.pv },
    moteurs: lu.rang === null ? null : { rang: lu.rang },
    systemes: Object.fromEntries(idsSystemes(combat).map((id) => [id, { etat: lu.systemes[id] ?? 'sain' }])),
    armes_posees: {}, armes_otees: {}, equipage, reperes: {},
  };
  if (source?.fiche != null) for (const c of champsReport(etat)) etat.reperes[c.chemin] = { seance: c.seance, fiche: c.seance };
  return etat;
}

/** The durable state as this sheet reads it: capped, and without what the sheet no longer has. */
function lireDurable(c: CombatResolu, d: DurableVaisseau | null): { pv: number; rang: number | null; systemes: Record<string, EtatSysteme> } {
  const { pv, moteurs, systemes } = d ?? DURABLE_INTACT;
  const max = rangMax(c);
  return {
    pv: pv === null ? c.pv : borner(pv, 0, c.pv),
    rang: max === null ? null : moteurs === null ? max : borner(moteurs, RANG_DETRUIT, max),
    systemes: Object.fromEntries(idsSystemes(c).map((id) => [id, possede(systemes, id) ? systemes[id]! : 'sain'])),
  };
}

function valider(brut: unknown): { etat: EtatVaisseau } | { erreur: { chemin: string; raison: string } } {
  const lu = schemaEtatVaisseau.safeParse(brut);
  const erreur = (chemin: string, raison: string) => ({ erreur: { chemin, raison } });
  if (!lu.success) return erreur(`/${lu.error.issues[0]!.path.map((p) => seg(String(p))).join('/')}`, lu.error.issues[0]!.message);
  const e = lu.data;
  if (e.coque.pv > e.derive.pv_max) return erreur('/coque/pv', 'more hull points than the maximum');
  if ((e.moteurs === null) !== (e.derive.rang_max === null)) return erreur('/moteurs', 'engines and their best rating go together');
  if (e.moteurs !== null && e.moteurs.rang > e.derive.rang_max!) return erreur('/moteurs/rang', 'a rating above the best one');
  // A post held by someone who is not aboard is NOT a fault: an undo may leave one, and an undo is never blocked. The readers
  // below pass over it.
  return { etat: e };
}

// ---- What the episodes and the screens read. Pure functions of the state.

/** Whether its crew is one of characters, post by post, rather than the crew of the sheet, set as a whole. */
export const parEquipiers = (e: EtatVaisseau): boolean => e.combat.equipage.genre === 'joueurs' || Object.keys(e.equipage.a_bord).length > 0;

/** The figures of a ship in play, every layer counted. */
export interface ChiffresVaisseau {
  pv: number; pv_max: number; ca: number; armure: number;
  /** `null`: it does not move. The effects of a turn are the episode's to add. */
  vitesse: number | null;
  moteurs: { rang: number; rang_max: number } | null;
  /** `null`: to compute from who is aboard (`equipage-joueurs`), unless the GM set the figure. */
  pc: number | null; competence: number | null; initiative: number | null;
}
/** The figures of a ship in play. */
export function chiffres(e: EtatVaisseau): ChiffresVaisseau {
  const { combat: c, reglages: r, ajustements: a } = e;
  const pnj = c.equipage.genre === 'pnj' && !parEquipiers(e) ? c.equipage : null;
  return {
    pv: e.coque.pv, pv_max: e.derive.pv_max,
    ca: r.ca ?? c.ca, armure: r.armure ?? c.armure,
    vitesse: c.vitesse === null ? null : r.vitesse ?? c.vitesse,
    moteurs: e.moteurs === null ? null : { rang: e.moteurs.rang, rang_max: e.derive.rang_max! },
    pc: r.pc ?? (pnj ? a.pc ?? pnj.pc : null),
    competence: r.competence ?? (pnj ? a.competence ?? pnj.competence : null),
    initiative: r.initiative ?? (pnj ? a.initiative ?? pnj.initiative ?? 0 : null),
  };
}

const deLaFiche = (e: EtatVaisseau, id: string): boolean => e.combat.armes.some((a) => a.id === id);
/**
 * A weapon as it is played: its state, whether it is kept, and its bonus to hit (`null`: that of who fires). `posee`: laid at the
 * table, the sheet does not have it; `changee`: the sheet's, as the GM changed it.
 */
export interface ArmeEnJeu extends ArmeResolue { etat: EtatSysteme; gardee: boolean; posee: boolean; changee: boolean; bonus: number | null }
/** Every weapon of a ship, those set aside included (`gardee: false`): those of the sheet, then those laid at the table. */
export function armesEnJeu(e: EtatVaisseau): ArmeEnJeu[] {
  const { competence } = chiffres(e);
  const equipage = e.combat.equipage.genre === 'pnj' && !parEquipiers(e) ? e.combat.equipage : null;
  const couches = equipage === null ? [e.reglages.bonus] : [e.reglages.bonus, e.ajustements.bonus, equipage.bonus ?? {}];
  const bonus = (cle: string, propre?: number): number | null =>
    couches.find((couche) => possede(couche, cle))?.[cle] ?? propre ?? (competence === null ? null : bonusParDefaut(competence));
  const lue = (id: string) => ({ etat: e.systemes[id]?.etat ?? ('sain' as const), gardee: !possede(e.armes_otees, id) });
  const posees = Object.entries(e.armes_posees).filter(([id]) => !deLaFiche(e, id)).sort(([, a], [, b]) => a.ordre - b.ordre);
  return [
    ...e.combat.armes.map((a) => {
      const { ordre: _ordre, bonus: _bonus, ...changee } = possede(e.armes_posees, a.id) ? e.armes_posees[a.id]! : { ...a, ordre: 0 };
      return { ...a, ...changee, ...lue(a.id), posee: false, changee: possede(e.armes_posees, a.id), bonus: bonus(a.cle) };
    }),
    ...posees.map(([id, { ordre: _ordre, bonus: propre, ...a }]) => ({ id, ...a, ...lue(id), posee: true, changee: false, bonus: bonus(a.cle, propre) })),
  ];
}

/** Who holds a post, `null` when nobody aboard does. */
export function titulaire(e: EtatVaisseau, poste: Poste): string | null {
  const cle = e.equipage.postes[poste];
  return cle !== undefined && possede(e.equipage.a_bord, cle) ? cle : null;
}
/** The posts of someone aboard. */
export const postesDe = (e: EtatVaisseau, cle: string): Poste[] => POSTES.filter((p) => titulaire(e, p) === cle);
/** Those aboard, with their posts, in the order they came. */
export const equipageEnJeu = (e: EtatVaisseau): { participant: string; postes: Poste[]; capitaine_stellaire: boolean | null }[] =>
  Object.entries(e.equipage.a_bord).map(([participant, m]) => ({ participant, postes: postesDe(e, participant), ...m }));
/** How many act: those who hold a post, one at least as soon as someone is aboard; 0 for a crew set as a whole. */
export function acteurs(e: EtatVaisseau): number {
  const l = equipageEnJeu(e);
  return l.length === 0 ? 0 : Math.max(1, l.filter((m) => m.postes.length > 0).length);
}
/** What a ship with no hull point left has become: a fighter is destroyed, any other drifts. `null`: it still has some. */
export const hors = (e: EtatVaisseau): 'detruit' | 'desempare' | null =>
  e.coque.pv > 0 ? null : e.combat.classe === 'chasseur' ? 'detruit' : 'desempare';

/** The systems a hit may reach, by id: the weapons kept, the other systems, the engines, less what is destroyed. */
export const systemesAViser = (e: EtatVaisseau): string[] => [
  ...Object.entries(e.systemes).filter(([id, s]) => s.etat !== 'detruit' && !possede(e.armes_otees, id)).map(([id]) => id),
  ...(e.moteurs !== null && e.moteurs.rang > RANG_DETRUIT ? [ID_MOTEURS] : []),
];
/** The name of a system, of a weapon or of the engines. */
export function nomSysteme(e: EtatVaisseau, id: string): string {
  if (id === ID_MOTEURS) return 'Moteurs';
  return possede(e.armes_posees, id) ? e.armes_posees[id]!.nom : [...e.combat.armes, ...e.combat.systemes].find((s) => s.id === id)?.nom ?? id;
}

// ---- The deltas the episodes write here, so that nobody makes them twice.

const valeur = (espace: string, chemin: string, apres?: unknown, avant?: unknown): Ecart =>
  ({ espace, chemin, g: 'valeur', ...(avant === undefined ? {} : { avant }), ...(apres === undefined ? {} : { apres }) });
/** The delta that takes hull points away (negative) or gives some back. */
export const ecartCoque = (espace: string, delta: number): Ecart => ({ espace, chemin: '/coque/pv', g: 'nombre', delta, bornes: BORNES_COQUE });
/** The hull points a delta really moves: signed, after the bounds. */
export const coqueBougee = (e: EtatVaisseau, delta: number): number => borner(e.coque.pv + delta, 0, e.derive.pv_max) - e.coque.pv;
/** The delta of a system that is hit: one step down (in order, disabled, destroyed); the engines lose one rating. */
export function ecartSystemeTouche(espace: string, e: EtatVaisseau, id: string): Ecart | null {
  if (id === ID_MOTEURS) return e.moteurs === null ? null : { espace, chemin: '/moteurs/rang', g: 'nombre', delta: -1, bornes: BORNES_MOTEURS };
  const etat = possede(e.systemes, id) ? e.systemes[id]!.etat : null;
  return etat === null || etat === 'detruit' ? null : valeur(espace, cheminSysteme(id), etat === 'sain' ? 'desactive' : 'detruit', etat);
}

/** The deltas that lay what an encounter adjusts on a ship ALREADY in the session: its layer is replaced as a whole. */
export function ecartsAjustements(espace: string, a: AjustementsCombat): Ecart[] {
  const { equipiers, bonus = {}, ...couche } = a;
  const assis = equipageDepart(equipiers);
  return [
    valeur(espace, '/ajustements', { ...couche, bonus }),
    ...Object.entries(assis.a_bord).map(([cle, m]) => valeur(espace, `/equipage/a_bord/${seg(cle)}`, m)),
    ...POSTES.flatMap((p) => (assis.postes[p] === undefined ? [] : [valeur(espace, `/equipage/postes/${p}`, assis.postes[p])])),
  ];
}

/**
 * The deltas of a refresh (§ 4.3): the sheet read again, its maximums and its systems. Neither the wounds, nor the crew, nor what
 * the GM set move: a maximum set by hand stays. What was intact stays intact:
 * a hull or engines at their best follow a best that grows, else a better design would show a ship that was never hit as hit.
 */
export function ecartsRafraichir(espace: string, e: EtatVaisseau, amorce: AmorceVaisseau): Ecart[] {
  const { combat, source } = amorce;
  const max = rangMax(combat);
  const ids = idsSystemes(combat);
  const pv_max = e.derive.pv_max === e.combat.pv ? combat.pv : e.derive.pv_max;
  return [
    valeur(espace, '/combat', combat), valeur(espace, '/source', source), valeur(espace, '/nom', amorce.nom),
    valeur(espace, '/derive', { pv_max, rang_max: max }),
    ecartCoque(espace, e.coque.pv === e.derive.pv_max ? Math.max(0, pv_max - e.coque.pv) : 0),
    ...(max === null ? [valeur(espace, '/moteurs', null)]
      : e.moteurs === null ? [valeur(espace, '/moteurs', { rang: max })]
      : [{ espace, chemin: '/moteurs/rang', g: 'nombre' as const, delta: e.moteurs.rang === e.derive.rang_max ? Math.max(0, max - e.moteurs.rang) : 0, bornes: BORNES_MOTEURS }]),
    ...ids.filter((id) => !possede(e.systemes, id)).map((id) => valeur(espace, `/systemes/${seg(id)}`, { etat: 'sain' })),
    ...Object.keys(e.systemes).filter((id) => !ids.includes(id) && !possede(e.armes_posees, id)).map((id) => valeur(espace, `/systemes/${seg(id)}`)),
  ];
}

// ---- The commands.

const reglable = z.int().nullable().optional();
const nomsPublics = ['swn.vaisseau.touche', 'swn.vaisseau.repare'] as const;
/** What the table reads of the players' ship: that it was hit or repaired, never by how much. */
const partTable = z.strictObject({ modele: z.enum(nomsPublics), donnees: z.strictObject({ qui: z.string() }) });
/** What those aboard read: their hull, which is theirs to know. */
const partSoi = z.strictObject({
  modele: z.enum(nomsPublics),
  donnees: z.strictObject({ qui: z.string(), points: z.int().min(0), reste: z.int().min(0), max: z.int().min(1) }),
});
const publicCoque = { table: partTable, soi: partSoi };

const commandes: Record<string, DefCommande> = {
  /** Hull points, by hand: negative takes away, positive gives back. */
  pv: { forme: 1, schema: z.strictObject({ delta: z.int().min(-10000).max(10000) }), public: publicCoque },
  /** Hull full, every system in order. */
  reparer: { forme: 1, schema: z.strictObject({}), public: publicCoque },
  /** The state of a system or a weapon; for the engines (`moteurs`), `rang` or one of the three states. */
  systeme: { forme: 1, schema: z.strictObject({ id: z.string().min(1).max(200), etat: z.enum(ETATS_SYSTEME).optional(), rang: z.int().min(RANG_DETRUIT).optional() }) },
  /** Seats someone, coming aboard if need be; `poste: null`: aboard, with no post. */
  equipage: { forme: 1, schema: z.strictObject({ membre: refParticipant(), poste: schemaPoste.nullable() }) },
  poste_liberer: { forme: 1, schema: z.strictObject({ poste: schemaPoste }) },
  debarquer: { forme: 1, schema: z.strictObject({ membre: refParticipant() }) },
  /** Whether a member is a stellar captain; `null`: as their own sheet says. */
  stellaire: { forme: 1, schema: z.strictObject({ membre: refParticipant(), capitaine_stellaire: z.boolean().nullable() }) },
  /** `durable`: the ship changes hands for good, to carry on its lore sheet at the report. */
  camp: { forme: 1, schema: z.strictObject({ camp: z.enum(CAMPS_VAISSEAU), durable: z.literal(true).optional() }) },
  /** Figures by hand; `null` gives the sheet's back. `bonus` is by weapon KEY, as in the sheet. */
  regler: {
    forme: 1,
    schema: z.strictObject({
      ca: reglable, vitesse: reglable, armure: z.int().min(0).nullable().optional(), pv_max: z.int().min(1).nullable().optional(),
      pc_max: z.int().min(0).nullable().optional(), competence: reglable, initiative: reglable,
      bonus: z.record(z.string().min(1).max(64), z.int().nullable()).optional(),
    }),
  },
  arme: { forme: 1, schema: z.strictObject({ id: z.string().min(1).max(200), garde: z.boolean() }) },
  /** Lays a weapon on the ship, or changes one it has (`id`). Without `bonus`, a weapon of the sheet hits as the sheet says. */
  arme_poser: {
    forme: 1,
    schema: z.strictObject({
      id: z.string().min(1).max(200).optional(), nom: z.string().min(1).max(120), degats: z.string().min(1).max(60),
      perforant: z.int().min(0).optional(), traits: z.array(z.string().min(1).max(60)).max(12).optional(), bonus: z.int().optional(),
    }),
  },
  /** Figures and weapons as at the start. The wounds and the crew stay; the hull is only capped. */
  comme_au_depart: { forme: 1, schema: z.strictObject({}) },
  /** An improvised ship deserves a combat sheet: the report will list it. */
  garder: { forme: 1, schema: z.strictObject({}) },
};

const schemaValeursFiche = z.strictObject({
  ca: z.int().optional(), vitesse: z.int().optional(), armure: z.int().min(0).optional(), pv_max: z.int().min(1).optional(),
  pc_max: z.int().min(0).optional(), competence: z.int().optional(), initiative: z.int().optional(), bonus: bonusParArme.optional(),
});
type ValeursFiche = z.infer<typeof schemaValeursFiche>;
const schemaArmeFiche = z.strictObject({ nom: z.string(), degats: z.string(), perforant: z.int().min(0), traits: z.array(z.string()), bonus: z.int().optional() });

const durables: Record<string, DefDurable> = {
  change_de_mains: { forme: 1, schema: z.strictObject({ type: z.literal('change_de_mains'), de: z.enum(CAMPS_VAISSEAU), vers: z.enum(CAMPS_VAISSEAU) }) },
  creer_fiche: { forme: 1, schema: z.strictObject({ type: z.literal('creer_fiche'), nom: nomCourt }) },
  /** Figures the GM set at the table, to carry on the sheet: only those the sheet has and says otherwise. */
  regler_fiche: { forme: 1, schema: z.strictObject({ type: z.literal('regler_fiche'), valeurs: schemaValeursFiche }) },
  /** A weapon laid, changed or set aside at the table, to carry on the sheet. */
  armer_fiche: { forme: 1, schema: z.strictObject({ type: z.literal('armer_fiche'), geste: z.enum(['ajouter', 'changer', 'oter']), id: z.string().min(1).max(200), arme: schemaArmeFiche }) },
};

/** What others may write here. `corriger` has no bound, so the hull and the engines are not open to it: `pv` and `systeme` do it. */
const chemins: CheminOuvert[] = [
  { chemin: '/coque/pv', g: 'nombre', par: 'episode' },
  { chemin: '/moteurs/rang', g: 'nombre', par: 'episode' },
  { chemin: '/systemes/*/etat', g: 'valeur', mj: true, par: 'episode' },
  { chemin: '/camp', g: 'valeur', mj: true, par: 'episode' },
  { chemin: '/ajustements', g: 'valeur', par: 'episode' },
  { chemin: '/equipage/a_bord/*', g: 'valeur', par: 'episode' },
  { chemin: '/equipage/postes/*', g: 'valeur', par: 'episode' },
];

const refus = (code: string, raison: string, champ?: string): Decision => ({ refus: { code, raison, ...(champ === undefined ? {} : { champ }) } });
const cleDe = (espace: string): string => espace.slice('entite:'.length);

/** What an entry says besides its deltas. */
interface Suite { dit: Dit; mesures?: Mesure[]; durables?: Durable[]; public?: EntreeDecidee['public'] }
const une = (c: Commande, ecarts: Ecart[], s: Suite): Decision => ({
  entrees: [{
    sorte: c.sorte, forme: c.forme, regles: REGLES, donnees: c.donnees, ecarts, annulable: 'toujours', ...s,
    ...(c.remplace === undefined ? {} : { remplace: c.remplace }), ...(c.cause === undefined ? {} : { cause: c.cause }),
  }],
});

/** What the sheet says of each figure the GM may set, a players' crew having none; `undefined`: the sheet has no such figure. */
function valeursFiche(e: EtatVaisseau): Omit<ValeursFiche, 'bonus'> {
  const { combat: c } = e;
  const pnj = c.equipage.genre === 'pnj' && !parEquipiers(e) ? c.equipage : null;
  return {
    ca: c.ca, armure: c.armure, pv_max: c.pv, ...(c.vitesse === null ? {} : { vitesse: c.vitesse }),
    ...(pnj === null ? {} : { pc_max: pnj.pc, competence: pnj.competence, initiative: pnj.initiative ?? 0 }),
  };
}
/** The action that proposes figures at the report; none for an improvised ship, nor for a figure that is the sheet's. */
function aReporter(e: EtatVaisseau, cle: string, action: Record<string, unknown> | null): Pick<Suite, 'durables'> {
  return e.source === null || action === null ? {} : { durables: [{ n: 1, participant: cle, forme: 1, action }] };
}
function reglageDeFiche(e: EtatVaisseau, donnees: Record<string, unknown>): Record<string, unknown> | null {
  const fiche: Record<string, number | undefined> = valeursFiche(e);
  const { equipage: eq, armes } = e.combat;
  const valeurs: Record<string, unknown> = Object.fromEntries(Object.entries(donnees).filter(([k, v]) => typeof v === 'number' && fiche[k] !== undefined && fiche[k] !== v));
  if (eq.genre === 'pnj' && !parEquipiers(e)) {
    const bonus = Object.entries((donnees.bonus ?? {}) as Record<string, number | null>)
      .filter(([cle, v]) => v !== null && armes.some((a) => a.cle === cle) && v !== (eq.bonus?.[cle] ?? bonusParDefaut(eq.competence)));
    if (bonus.length > 0) valeurs.bonus = Object.fromEntries(bonus);
  }
  return Object.keys(valeurs).length === 0 ? null : { type: 'regler_fiche', valeurs };
}

/** The public parts of a change of the hull: only of the players' ship, and the figures for those aboard only. */
function partsCoque(l: Lecture, espace: string, e: EtatVaisseau, bouge: number): EntreeDecidee['public'] {
  const qui = l.participant(cleDe(espace))?.pid;
  if (e.camp !== 'joueurs' || qui === undefined || bouge === 0) return undefined;
  const modele = bouge < 0 ? 'swn.vaisseau.touche' : 'swn.vaisseau.repare';
  const soi: PartLue = { modele, donnees: { qui, points: Math.abs(bouge), reste: e.coque.pv + bouge, max: e.derive.pv_max } };
  const aBord = Object.keys(e.equipage.a_bord).filter((cle) => l.participant(cle) !== undefined);
  return { table: { modele, donnees: { qui } }, ...(aBord.length === 0 ? {} : { soi: Object.fromEntries(aBord.map((cle) => [cle, soi])) }) };
}
const mesureCoque = (nom: 'perdue' | 'rendue' | 'reglee', points: number, cible: string, ecart: number): Mesure =>
  ({ nom: `swn.vaisseau.coque_${nom}`, valeur: points, cible, ecart });

/** The deltas that take someone off a ship: their posts, themselves, and the side it takes back when the last player leaves. */
function quitter(l: Lecture, espace: string, e: EtatVaisseau, membre: string): Ecart[] {
  const reste = Object.keys(e.equipage.a_bord).filter((cle) => cle !== membre);
  const pj = (cle: string): boolean => l.participant(cle)?.genre === GENRE_PJ;
  return [
    ...postesDe(e, membre).map((p) => valeur(espace, `/equipage/postes/${p}`, undefined, membre)),
    valeur(espace, `/equipage/a_bord/${seg(membre)}`),
    ...(e.camp === 'joueurs' && e.camp_vide !== 'joueurs' && pj(membre) && !reste.some(pj) ? [valeur(espace, '/camp', e.camp_vide, e.camp)] : []),
  ];
}

/**
 * The deltas that seat someone aboard (`swn/vaisseau:equipage`), exported for an episode that boards a ship: the holder of the
 * post gives it up, the member leaves the ship they were on, and a player character who comes aboard makes it the players'.
 */
export function ecartsEmbarquer(l: Lecture, espace: string, membre: string, poste: Poste | null): Ecart[] {
  const e = l.etat<EtatVaisseau>(espace)!;
  const ailleurs = l.espaces('entite:').filter((s) => s !== espace && l.participant(cleDe(s))?.genre === MODULE_VAISSEAU);
  const prend = l.participant(membre)?.genre === GENRE_PJ && e.camp !== 'joueurs';
  return [
    ...ailleurs.flatMap((s) => {
      const autre = l.etat<EtatVaisseau>(s);
      return autre && possede(autre.equipage.a_bord, membre) ? quitter(l, s, autre, membre) : [];
    }),
    ...(possede(e.equipage.a_bord, membre) ? [] : [valeur(espace, `/equipage/a_bord/${seg(membre)}`, { capitaine_stellaire: null })]),
    ...(poste === null
      ? postesDe(e, membre).map((p) => valeur(espace, `/equipage/postes/${p}`, undefined, membre))
      : [valeur(espace, `/equipage/postes/${poste}`, membre, titulaire(e, poste) ?? undefined)]),
    ...(prend ? [valeur(espace, '/camp', 'joueurs', e.camp)] : []),
  ];
}

type Geste = (l: Lecture, c: Commande, espace: string, e: EtatVaisseau, hasard: Hasard) => Decision;
const gestes: Record<string, Geste> = {
  pv: (l, c, espace, e) => {
    const delta = c.donnees.delta as number;
    if (delta === 0) return refus('rien_a_faire', 'Il faut dire combien de points de coque.', 'delta');
    const bouge = coqueBougee(e, delta);
    return une(c, [ecartCoque(espace, delta)], {
      mesures: [mesureCoque(delta < 0 ? 'perdue' : 'rendue', Math.abs(bouge), cleDe(espace), 0)],
      dit: { modele: 'swn.vaisseau.pv', donnees: { v: cleDe(espace), points: bouge, reste: e.coque.pv + bouge, max: e.derive.pv_max } },
      public: partsCoque(l, espace, e, bouge),
    });
  },
  reparer: (l, c, espace, e) => {
    const bouge = coqueBougee(e, e.derive.pv_max);
    return une(c, [
      ecartCoque(espace, e.derive.pv_max),
      ...(e.moteurs === null ? [] : [{ espace, chemin: '/moteurs/rang', g: 'nombre' as const, delta: e.derive.rang_max! - RANG_DETRUIT, bornes: BORNES_MOTEURS }]),
      ...Object.entries(e.systemes).filter(([, s]) => s.etat !== 'sain').map(([id, s]) => valeur(espace, cheminSysteme(id), 'sain', s.etat)),
    ], {
      mesures: [mesureCoque('rendue', bouge, cleDe(espace), 0)],
      dit: { modele: 'swn.vaisseau.reparer', donnees: { v: cleDe(espace) } },
      public: partsCoque(l, espace, e, bouge),
    });
  },
  systeme: (_l, c, espace, e) => {
    const { id, etat, rang } = c.donnees as { id: string; etat?: EtatSysteme; rang?: number };
    if ((etat === undefined) === (rang === undefined)) return refus('etat_requis', 'Il faut dire l’état du système, ou le rang des moteurs.', 'etat');
    if (id === ID_MOTEURS) {
      if (e.moteurs === null) return refus('sans_moteurs', 'Ce vaisseau n’a pas de moteurs.', 'id');
      const max = e.derive.rang_max!;
      const voulu = rang ?? (etat === 'sain' ? max : etat === 'desactive' ? 0 : RANG_DETRUIT);
      if (voulu > max) return refus('rang_trop_haut', `Le rang de ces moteurs est ${max} au plus.`, 'rang');
      // A rating said by hand is that rating, whatever is undone before it; the second delta keeps it within the best one.
      return une(c, [valeur(espace, '/moteurs/rang', voulu, e.moteurs.rang), { espace, chemin: '/moteurs/rang', g: 'nombre', delta: 0, bornes: BORNES_MOTEURS }],
        { dit: { modele: 'swn.vaisseau.moteurs', donnees: { v: cleDe(espace), rang: voulu, max } } });
    }
    if (rang !== undefined) return refus('rang_aux_moteurs', 'Seuls les moteurs ont un rang.', 'rang');
    if (!possede(e.systemes, id)) return refus('systeme_inconnu', 'Ce vaisseau n’a pas ce système.', 'id');
    return une(c, [valeur(espace, cheminSysteme(id), etat, e.systemes[id]!.etat)],
      { dit: { modele: 'swn.vaisseau.systeme', donnees: { v: cleDe(espace), systeme: nomSysteme(e, id), etat } } });
  },
  equipage: (l, c, espace, e) => {
    const { membre, poste } = c.donnees as { membre: string; poste: Poste | null };
    const qui = l.participant(membre)!; // the core refuses a reference that names nobody
    if (qui.genre === MODULE_VAISSEAU) return refus('pas_un_equipier', 'Un vaisseau ne monte pas à bord d’un autre.', 'membre');
    if (qui.genre !== GENRE_PJ && e.camp !== 'joueurs' && !parEquipiers(e)) {
      return refus('equipage_entier', 'L’équipage de ce vaisseau se règle dans son ensemble : PC, compétence, bonus.', 'membre');
    }
    return une(c, ecartsEmbarquer(l, espace, membre, poste), { dit: { modele: 'swn.vaisseau.equipage', donnees: { v: cleDe(espace), membre, poste } } });
  },
  poste_liberer: (_l, c, espace, e) => {
    const poste = c.donnees.poste as Poste;
    const membre = titulaire(e, poste);
    if (membre === null) return refus('poste_libre', 'Personne ne tient ce poste.', 'poste');
    return une(c, [valeur(espace, `/equipage/postes/${poste}`, undefined, membre)], { dit: { modele: 'swn.vaisseau.poste_libere', donnees: { v: cleDe(espace), membre, poste } } });
  },
  debarquer: (l, c, espace, e) => {
    const membre = c.donnees.membre as string;
    if (!possede(e.equipage.a_bord, membre)) return refus('pas_a_bord', 'Ce participant n’est pas à bord.', 'membre');
    return une(c, quitter(l, espace, e, membre), { dit: { modele: 'swn.vaisseau.debarque', donnees: { v: cleDe(espace), membre } } });
  },
  stellaire: (_l, c, espace, e) => {
    const { membre, capitaine_stellaire: oui } = c.donnees as { membre: string; capitaine_stellaire: boolean | null };
    if (!possede(e.equipage.a_bord, membre)) return refus('pas_a_bord', 'Ce participant n’est pas à bord.', 'membre');
    return une(c, [valeur(espace, `/equipage/a_bord/${seg(membre)}/capitaine_stellaire`, oui, e.equipage.a_bord[membre]!.capitaine_stellaire)],
      { dit: { modele: 'swn.vaisseau.stellaire', donnees: { v: cleDe(espace), membre, oui } } });
  },
  camp: (_l, c, espace, e) => {
    const vers = c.donnees.camp as CampVaisseau;
    const pourDeBon = c.donnees.durable === true;
    if (pourDeBon && e.source === null) return refus('sans_fiche', 'Ce vaisseau n’a pas de fiche : il n’y a rien à changer durablement.', 'durable');
    return une(c, [
      valeur(espace, '/camp', vers, e.camp),
      // The side chosen by hand is the one it goes back to; one that changes hands for good stays the players'.
      ...(vers !== 'joueurs' || pourDeBon ? [valeur(espace, '/camp_vide', vers, e.camp_vide)] : []),
    ], {
      dit: { modele: 'swn.vaisseau.camp', donnees: { v: cleDe(espace), camp: vers, durable: pourDeBon } },
      ...(pourDeBon ? { durables: [{ n: 1, participant: cleDe(espace), forme: 1, action: { type: 'change_de_mains', de: e.camp, vers } }] } : {}),
    });
  },
  regler: (_l, c, espace, e) => {
    const { pv_max, pc_max, bonus, ...simples } = c.donnees as { pv_max?: number | null; pc_max?: number | null; bonus?: Record<string, number | null> } & Record<string, number | null | undefined>;
    const inconnue = Object.keys(bonus ?? {}).find((cle) => !armesEnJeu(e).some((a) => a.cle === cle));
    if (inconnue !== undefined) return refus('arme_inconnue', 'Ce vaisseau n’a pas d’arme de cette clé.', `bonus.${inconnue}`);
    if (e.combat.vitesse === null && typeof simples.vitesse === 'number') return refus('sans_moteurs', 'Ce vaisseau n’a pas de moteurs.', 'vitesse');
    const champs: Record<string, number | null | undefined> = { ...simples, pc: pc_max };
    const ecarts = [
      ...Object.entries(champs).flatMap(([champ, v]) => (v === undefined ? [] : [valeur(espace, `/reglages/${champ}`, v ?? undefined, (e.reglages as Record<string, unknown>)[champ])])),
      ...Object.entries(bonus ?? {}).map(([cle, v]) => valeur(espace, `/reglages/bonus/${seg(cle)}`, v ?? undefined, e.reglages.bonus[cle])),
    ];
    if (pv_max === undefined && ecarts.length === 0) return refus('rien_a_faire', 'Il faut dire quel chiffre régler.');
    const suite: Suite = { dit: { modele: 'swn.vaisseau.regler', donnees: { v: cleDe(espace), valeurs: c.donnees } }, ...aReporter(e, cleDe(espace), reglageDeFiche(e, c.donnees)) };
    if (pv_max === undefined) return une(c, ecarts, suite);
    const max = pv_max ?? e.combat.pv;
    return une(c, [...ecarts, valeur(espace, '/derive/pv_max', max, e.derive.pv_max), ecartCoque(espace, 0)],
      { ...suite, mesures: [mesureCoque('reglee', Math.min(e.coque.pv, max) - e.coque.pv, cleDe(espace), ecarts.length + 1)] });
  },
  arme: (_l, c, espace, e) => {
    const { id, garde } = c.donnees as { id: string; garde: boolean };
    const arme = armesEnJeu(e).find((a) => a.id === id);
    if (arme === undefined) return refus('arme_inconnue', 'Ce vaisseau n’a pas cette arme.', 'id');
    const { nom, degats, perforant, traits } = arme;
    return une(c, [valeur(espace, `/armes_otees/${seg(id)}`, garde ? undefined : true)], {
      dit: { modele: garde ? 'swn.vaisseau.arme_gardee' : 'swn.vaisseau.arme_otee', donnees: { v: cleDe(espace), arme: nom } },
      ...aReporter(e, cleDe(espace), garde || arme.posee ? null : { type: 'armer_fiche', geste: 'oter', id, arme: { nom, degats, perforant, traits } }),
    });
  },
  arme_poser: (_l, c, espace, e, hasard) => {
    const { id: connue, nom, degats, perforant = 0, traits = [], bonus } = c.donnees as { id?: string; nom: string; degats: string; perforant?: number; traits?: string[]; bonus?: number };
    const fiche = e.combat.armes.find((a) => a.id === connue);
    if (connue !== undefined && fiche === undefined && !possede(e.armes_posees, connue)) return refus('arme_inconnue', 'Ce vaisseau n’a pas cette arme.', 'id');
    const id = connue ?? `arme-${hasard.cle()}`;
    const ordre = possede(e.armes_posees, id) ? e.armes_posees[id]!.ordre : Math.max(-1, ...Object.values(e.armes_posees).map((a) => a.ordre)) + 1;
    // The bonus of a weapon of the sheet has one place, by its key: two like weapons share it.
    const arme: ArmePosee = { cle: fiche?.cle ?? id, nom, degats, perforant, traits, ...(bonus === undefined || fiche ? {} : { bonus }), ordre };
    const connu = fiche !== undefined || possede(e.armes_posees, id);
    return une(c, [
      valeur(espace, `/armes_posees/${seg(id)}`, arme),
      ...(connu ? [] : [valeur(espace, `/systemes/${seg(id)}`, { etat: 'sain' })]),
      ...(fiche ? [valeur(espace, `/reglages/bonus/${seg(fiche.cle)}`, bonus, e.reglages.bonus[fiche.cle])] : []),
    ], {
      dit: { modele: connu ? 'swn.vaisseau.arme_changee' : 'swn.vaisseau.arme_posee', donnees: { v: cleDe(espace), arme: nom } },
      ...aReporter(e, cleDe(espace), { type: 'armer_fiche', geste: fiche ? 'changer' : 'ajouter', id, arme: { nom, degats, perforant, traits, ...(bonus === undefined ? {} : { bonus }) } }),
    });
  },
  comme_au_depart: (_l, c, espace, e) => une(c, [
    valeur(espace, '/reglages', { bonus: {} }),
    ...Object.keys(e.armes_posees).filter((id) => !deLaFiche(e, id)).map((id) => valeur(espace, `/systemes/${seg(id)}`)),
    valeur(espace, '/armes_posees', {}), valeur(espace, '/armes_otees', {}),
    valeur(espace, '/derive/pv_max', e.combat.pv, e.derive.pv_max), ecartCoque(espace, 0),
  ], {
    mesures: [mesureCoque('reglee', Math.min(e.coque.pv, e.combat.pv) - e.coque.pv, cleDe(espace), Object.keys(e.armes_posees).filter((id) => !deLaFiche(e, id)).length + 4)],
    dit: { modele: 'swn.vaisseau.comme_au_depart', donnees: { v: cleDe(espace) } },
  }),
  garder: (_l, c, espace, e) => {
    if (e.source !== null) return refus('deja_une_fiche', 'Ce vaisseau a déjà sa fiche de combat.');
    return une(c, [], {
      durables: [{ n: 1, participant: cleDe(espace), forme: 1, action: { type: 'creer_fiche', nom: e.nom } }],
      dit: { modele: 'swn.vaisseau.garder', donnees: { v: cleDe(espace) } },
    });
  },
};

// ---- The sentences.

const LIBELLES_REGLAGE: Record<string, string> = {
  ca: 'CA', vitesse: 'vitesse', armure: 'armure', pv_max: 'coque au plus', pc_max: 'PC par tour', competence: 'compétence', initiative: 'initiative',
};
const signe = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);
/** What a rating of the engines is worth, in words. */
export const direRang = (rang: number, max: number): string => (rang <= RANG_DETRUIT ? 'détruits' : rang === 0 ? 'désactivés' : `rang ${rang} sur ${max}`);

/** The data of every sentence of this module: each template has its own few. */
interface DonneesDit {
  v?: string; qui?: string; membre?: string; points?: number; reste: number; max: number; rang: number; systeme: string; etat: EtatSysteme;
  poste: Poste | null; oui: boolean | null; camp: CampVaisseau; durable?: boolean; arme: string;
  valeurs: Record<string, unknown> & { bonus?: Record<string, number | null> };
}

function dire(dit: Dit, noms: Noms): string {
  const d = dit.donnees as unknown as DonneesDit;
  const v = noms[d.v ?? d.qui ?? ''] ?? 'Un vaisseau';
  const membre = noms[d.membre ?? ''] ?? 'quelqu’un';
  const suite = (texte: string): string => `${v} : ${texte}.`;
  switch (dit.modele.slice('swn.vaisseau.'.length)) {
    case 'pv': return suite(`${signe(d.points ?? 0)} PV de coque, ${d.reste} sur ${d.max} (à la main)`);
    case 'touche': return d.points === undefined ? suite('touché') : suite(`−${d.points} PV de coque, il en reste ${d.reste} sur ${d.max}`);
    case 'repare': return d.points === undefined ? suite('réparé') : suite(`+${d.points} PV de coque, ${d.reste} sur ${d.max}`);
    case 'reparer': return suite('tout est réparé');
    case 'systeme': return suite(`${d.systeme} ${LIBELLES_ETAT[d.etat]}`);
    case 'moteurs': return suite(`moteurs ${direRang(d.rang, d.max)}`);
    case 'equipage': return suite(d.poste === null ? `${membre} à bord, sans poste` : `${membre} au poste ${LIBELLES_POSTE[d.poste]}`);
    case 'poste_libere': return suite(`${membre} quitte le poste ${LIBELLES_POSTE[d.poste!]}`);
    case 'debarque': return suite(`${membre} débarque`);
    case 'stellaire': return suite(d.oui === null ? `${membre}, capitaine stellaire d’après sa fiche` : `${membre} ${d.oui ? 'est' : 'n’est pas'} capitaine stellaire`);
    case 'camp': return suite(`${LIBELLES_CAMP[d.camp]}${d.durable ? ', pour de bon' : ''}`);
    case 'regler': {
      const { bonus, ...chiffre } = d.valeurs;
      const mots = Object.entries(chiffre).map(([k, n]) => `${LIBELLES_REGLAGE[k] ?? k} ${n === null ? 'comme à la fiche' : String(n)}`);
      return suite([...mots, ...(bonus && Object.keys(bonus).length > 0 ? ['bonus au toucher'] : [])].join(', ') + ' (à la main)');
    }
    case 'arme_gardee': return suite(`${d.arme} en service`);
    case 'arme_otee': return suite(`${d.arme} mise de côté`);
    case 'arme_posee': return suite(`arme posée, ${d.arme}`);
    case 'arme_changee': return suite(`${d.arme} changée`);
    case 'comme_au_depart': return suite('chiffres et armes comme au départ');
    case 'garder': return suite('à garder, une fiche de combat est à créer');
    default: return suite('changé');
  }
}

/** What a figure is worth in play now, in the words of `regler`. */
function chiffreEnJeu(e: EtatVaisseau, champ: string): number | null {
  const c = chiffres(e);
  return champ === 'pc_max' ? c.pc : (c as unknown as Record<string, number | null>)[champ] ?? null;
}
const LIBELLES_REPORT_CAMP: Record<CampVaisseau, string> = { joueurs: 'aux joueurs', allie: 'un allié', ennemi: 'un ennemi', neutre: 'neutre' };
/**
 * A durable action of a ship as the report shows it (§ 4.5): what the GM has to do by hand, and what has become of it since in the
 * session, so that an older change is never carried over a newer one. 200 characters at most, as the report asks.
 */
export function direDurable(e: EtatVaisseau, action: Record<string, unknown>): string {
  const nom = e.nom.slice(0, 60);
  if (action.type === 'creer_fiche') return `Créer la fiche de combat de « ${nom} »`;
  if (action.type === 'change_de_mains') {
    return `« ${nom} » change de mains : ${LIBELLES_REPORT_CAMP[action.vers as CampVaisseau] ?? 'à d’autres'}. Mettre ses relations à jour`;
  }
  const { origine } = e.combat;
  const ou = (coque: boolean): string => (coque && origine === 'conception' ? 'Modifier sa conception' : 'Modifier sa fiche de combat');
  if (action.type === 'regler_fiche') {
    const { bonus = {}, ...valeurs } = action.valeurs as ValeursFiche;
    const mots = [
      ...Object.entries(valeurs).map(([k, n]) => { const la = chiffreEnJeu(e, k); return `${LIBELLES_REGLAGE[k] ?? k} ${n}${la === n ? '' : ` (depuis : ${la ?? '–'})`}`; }),
      ...Object.entries(bonus).map(([cle, n]) => {
        const arme = armesEnJeu(e).find((a) => a.cle === cle);
        return `${(arme?.nom ?? cle).slice(0, 40)} ${signe(n)} pour toucher${arme?.bonus === n ? '' : ` (depuis : ${arme?.bonus == null ? '–' : signe(arme.bonus)})`}`;
      }),
    ];
    const coque = ['ca', 'vitesse', 'armure', 'pv_max'].some((k) => k in valeurs);
    return court(`« ${nom} » : ${mots.join(', ')}`, `. ${ou(coque)}`);
  }
  if (action.type === 'armer_fiche') {
    const { geste, id, arme } = action as unknown as { geste: 'ajouter' | 'changer' | 'oter'; id: string; arme: z.infer<typeof schemaArmeFiche> };
    const la = armesEnJeu(e).find((a) => a.id === id);
    const quoi = { ajouter: 'arme en plus', changer: 'arme changée', oter: 'arme en moins' }[geste];
    const detail = geste === 'oter' ? '' : ` (${[arme.degats, ...(arme.perforant > 0 ? [`perforant ${arme.perforant}`] : []), ...arme.traits.map((t) => t.replace(/_/g, ' ')), ...(arme.bonus === undefined ? [] : [`${signe(arme.bonus)} pour toucher`])].join(', ')})`;
    const pareille = la !== undefined && la.nom === arme.nom && la.degats === arme.degats && la.perforant === arme.perforant && la.traits.join() === arme.traits.join();
    const depuis = geste === 'oter' ? (la?.gardee ? ', remise depuis' : '')
      : la === undefined ? ', retirée depuis' : !la.gardee ? ', mise de côté depuis' : pareille ? '' : ', changée depuis';
    return court(`« ${nom} » : ${quoi}, ${arme.nom}${detail}`, `${depuis}. ${ou(true)}`);
  }
  return `« ${nom} » : à reporter à la main`;
}
/** A text and its end within the length of a line of the report: the end is never the part that is cut. */
const court = (texte: string, fin: string): string => (texte.length + fin.length <= 200 ? texte : `${texte.slice(0, 199 - fin.length)}…`) + fin;

// ---- What the players see.

/** What someone aboard reads of their ship, under the public names only. */
function vuePour(e: EtatVaisseau, l: Lecture, tenus: readonly string[]): unknown {
  if (!Object.keys(e.equipage.a_bord).some((cle) => tenus.includes(cle))) return null;
  return {
    nom: e.nom, classe: e.combat.classe, hors: hors(e), ...chiffres(e),
    armes: armesEnJeu(e).filter((a) => a.gardee).map(({ id, nom, degats, perforant, traits, etat }) => ({ id, nom, degats, perforant, traits, etat })),
    systemes: e.combat.systemes.map((s) => ({ ...s, etat: e.systemes[s.id]?.etat ?? 'sain' })),
    postes: Object.fromEntries(POSTES.map((p) => { const cle = titulaire(e, p); return [p, cle === null ? null : l.participant(cle)?.pid ?? null]; })),
  };
}

/** The entity module of the ships. */
export const vaisseau: ModuleSeance<EtatVaisseau> = {
  cle: MODULE_VAISSEAU, role: 'entite', regles: REGLES, forme: FORME,
  commandes, chemins, durables,
  vide, valider,
  migrer: (etat) => etat as EtatVaisseau,
  decider: (l, c, hasard) => {
    const espace = c.espace!;
    const e = l.etat<EtatVaisseau>(espace);
    const geste = gestes[c.sorte.slice(MODULE_VAISSEAU.length + 1)];
    if (e === undefined || geste === undefined) return refus('commande_inconnue', 'Ce vaisseau ne connaît pas ce geste.');
    return geste(l, c, espace, e, hasard);
  },
  /** Those aboard hold the ship (§ 10.2). */
  participants: (e) => Object.keys(e.equipage.a_bord),
  /** The table reads the players' ship; how it sees another one is said by the episode. */
  vue: (e) => (e.camp === 'joueurs' ? { nom: e.nom, hors: hors(e) } : null),
  vuePour, dire,
};

// ---- The report (§ 4.5). The service reads and writes the durable state; the comparison is here, pure.

interface ChampReport { chemin: string; libelle: string; seance: number | string | null; lire(d: ReturnType<typeof lireDurable>): number | string | null; ecrire(d: DurableVaisseau, v: never): DurableVaisseau; max?: number; bas?: number }

/** The reportable fields of a ship, and what each is worth in the session. */
function champsReport(e: EtatVaisseau): ChampReport[] {
  const { combat: c } = e;
  const max = rangMax(c);
  return [
    { chemin: '/coque/pv', libelle: 'Coque', seance: Math.min(e.coque.pv, c.pv), bas: 0, max: c.pv, lire: (d) => d.pv, ecrire: (d, v: number) => ({ ...d, pv: v >= c.pv ? null : v }) },
    ...(max === null || e.moteurs === null ? [] : [{
      chemin: '/moteurs/rang', libelle: 'Moteurs', seance: Math.min(e.moteurs.rang, max), bas: RANG_DETRUIT, max,
      lire: (d: ReturnType<typeof lireDurable>) => d.rang, ecrire: (d: DurableVaisseau, v: number) => ({ ...d, moteurs: v >= max ? null : v }),
    }]),
    ...idsSystemes(c).map((id) => ({
      chemin: cheminSysteme(id), libelle: nomSysteme(e, id).slice(0, 200) || id.slice(0, 200), seance: e.systemes[id]?.etat ?? 'sain',
      lire: (d: ReturnType<typeof lireDurable>) => d.systemes[id]!,
      ecrire: (d: DurableVaisseau, v: EtatSysteme) => {
        const { [id]: _avant, ...autres } = d.systemes;
        return { ...d, systemes: v === 'sain' ? autres : { ...autres, [id]: v } };
      },
    })),
  ];
}

type Compare = Extract<LigneReport, { sorte: 'champ' }>;
function comparer(e: EtatVaisseau, champ: ChampReport, durable: DurableVaisseau): Compare {
  const { chemin, libelle, seance } = champ;
  const fiche = champ.lire(lireDurable(e.combat, durable));
  // A field with no marker appeared since the start (a refresh): what the sheet says is where it began.
  const repere = (possede(e.reperes, chemin) ? e.reperes[chemin]! : { seance: fiche, fiche }) as { seance: number | string | null; fiche: number | string | null };
  const [ici, la] = [seance !== repere.seance, fiche !== repere.fiche];
  const proposition = seance === fiche ? (ici || la ? 'garder' : 'rien') : !ici ? (la ? 'garder' : 'rien') : la ? 'conflit' : 'ecrire';
  const difference = typeof seance === 'number' && typeof fiche === 'number' && typeof repere.seance === 'number'
    ? { difference: borner(fiche + seance - repere.seance, champ.bas!, champ.max!) } : {};
  return { sorte: 'champ', chemin, libelle, repere, seance, fiche, proposition, ...difference };
}

/** The lines of the report for the fields of a ship: none for one with no lore sheet, which has nothing to compare with. */
export const lignesReport = (e: EtatVaisseau, durable: DurableVaisseau): Compare[] =>
  (e.source?.fiche == null ? [] : champsReport(e).map((c) => comparer(e, c, durable)));

/**
 * The GM's choices applied (§ 4.5): the durable state to write, and the deltas that move the two markers of each field chosen.
 * `invalide` names the path of a choice that means nothing: a field this ship does not report, a difference between two words.
 */
export function appliquerReport(e: EtatVaisseau, espace: string, durable: DurableVaisseau, choix: readonly Extract<ChoixReport, { sorte: 'champ' }>[]):
{ durable: DurableVaisseau; ecarts: Ecart[] } | { invalide: string } {
  const champs = e.source?.fiche == null ? [] : champsReport(e);
  let out = durable;
  const ecarts: Ecart[] = [];
  const vus = new Set<string>();
  for (const { chemin, choix: pris } of choix) {
    const champ = champs.find((c) => c.chemin === chemin);
    if (!champ || vus.has(chemin)) return { invalide: chemin };
    vus.add(chemin);
    const ligne = comparer(e, champ, durable);
    if (pris === 'difference' && ligne.difference === undefined) return { invalide: chemin };
    const ecrit = pris === 'fiche' ? ligne.fiche : pris === 'seance' ? ligne.seance : ligne.difference;
    if (pris !== 'fiche') out = champ.ecrire(out, ecrit as never);
    ecarts.push(valeur(espace, cheminRepere(chemin), { seance: ligne.seance, fiche: ecrit }));
  }
  return { durable: out, ecarts };
}
