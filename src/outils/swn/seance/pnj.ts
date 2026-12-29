import { z } from 'zod';

import type { Commande, Decision, DefCommande, EntreeDecidee, Lecture, ModuleSeance, Noms, Proposition } from '../../table/seance/contrat.js';
import type { Ecart, EcartNombre } from '../../table/seance/ecarts.js';
import type { Dit, Mesure, Ou } from '../../table/seance/entree.js';
import type { EtatFil } from '../../table/seance/types-fil.js';
import {
  migrerProfil, MOTIF_CLE_PROFIL, pvDeProfil, pvParDV, resoudreProfil, schemaProfilResolu,
  type ActionResolue, type ArmeLue, type LectureResolution, type ProfilResolu,
} from './profil.js';
import { MOTIF_DES_PROFIL, schemaAjustementsProfil, schemaProfil, type AjustementsProfil, type Declencheur, type Profil } from './types-profil.js';

/**
 * The entity module of an NPC, alone or in a squad (session model § 4.1, § 5.3, § 6.5): `swn/pnj`. ONE participant for a
 * whole squad, each member with its own hit points; the chief of a squad is a participant of its own.
 *
 * The profile is frozen when the NPC comes in and NEVER changes afterwards: what the GM sets is in `reglages` and `armes`,
 * what a fight played is in `declenches`, and the figures in play are read by `profilEnJeu`. « As at the start » is then to
 * empty the settings, since a module never reads the start of a document.
 *
 * What follows the module is what the episodes of the game system use to write in this state (`coup`, `ecartsReglages`,
 * `ecartsAction`, `ecartsDeclencheur`): one rule, one place. Everything returns deltas; nothing here writes.
 */

/** The key of this module, and of the kind of participant it owns. */
export const MODULE_PNJ = 'swn/pnj';
/** The measures of hit points, shared by the entities and the fights of the game system. */
export const MESURE_PV_PERDUS = 'swn.pv_perdus';
export const MESURE_PV_RENDUS = 'swn.pv_rendus';

/** A squad holds thirty members at most (the bound of the profile). */
export const MEMBRES_MAX = 30;
/** The key of a member: `m1`, `m2`… */
export const MOTIF_MEMBRE = /^m[1-9][0-9]?$/;
/** On whose side an NPC plays. */
export const CAMPS = ['ennemi', 'allie', 'neutre'] as const;
export type Camp = (typeof CAMPS)[number];

const cle = z.string().regex(MOTIF_CLE_PROFIL);
const parCle = <T extends z.ZodType>(valeur: T) => z.record(cle, valeur);
const membre = z.string().regex(MOTIF_MEMBRE);

/** A weapon given in play: its own dice, never the damage bonus of the one who holds it, which `profilEnJeu` leaves apart. */
export const schemaArmeEnJeu = z.strictObject({
  nom: z.string().trim().min(1).max(80),
  degats: z.string().regex(MOTIF_DES_PROFIL),
  arme: z.string().min(1).max(64).optional(),
  toucher: z.int().min(-5).max(30).optional(),
  fois: z.int().min(1).max(9).optional(),
  portee_m: z.int().min(0).optional(),
});
export type ArmeEnJeu = z.infer<typeof schemaArmeEnJeu>;
/** An object an NPC carries in play: a name, a quantity, the key of the equipment catalogue when it has one. No effect. */
export const schemaObjetPnj = z.strictObject({ nom: z.string().trim().min(1).max(120), qte: z.int().min(1).max(999), objet: z.string().min(1).max(64).optional() });
export type ObjetPnj = z.infer<typeof schemaObjetPnj>;

/**
 * What a named NPC keeps from one session to the next (§ 6.5), shape 1: the hit points of its one member, what is left of
 * its resources, its objects. The column `swn_pnj_etats.etat`.
 */
export const FORME_DURABLE_PNJ = 1;
export const schemaDurablePnj = z.strictObject({ pv: z.int().min(0), ressources: parCle(z.int().min(0)), objets: parCle(schemaObjetPnj) });
export type DurablePnj = z.infer<typeof schemaDurablePnj>;

/** What is set of a profile for one NPC in play: what an encounter adjusts, but the fixed hit points, and its skill. */
const reglages = schemaAjustementsProfil.omit({ pv_fixe: true }).extend({ competence: schemaProfil.shape.competence });
export type ReglagesPnj = z.infer<typeof reglages>;

/**
 * The state of an NPC in a session, shape 1 (§ 6.5).
 *
 * - `source`: the profile it comes from, its version and that of the catalogue; `null` for an improvised one.
 * - `profil`: that profile resolved, with the adjustments of the encounter. Frozen.
 * - `reglages`, `armes`, `objets`: what the GM changes. `armes` is by key of action: a weapon given (a new key) or taking the
 *   place of one, `null` for one taken away. `objets_depart`: what `comme_au_depart` gives back.
 * - `membres`: a member is standing when it has hit points and has not fled.
 * - `ressources`: `reste` is what can still be spent; `engage`, for Effort, what will come back and when.
 * - `scene_effort`: the scene in which something was last spent.
 * - `usages`: how often an action was used, in which round, episode, scene; `recharge` while it waits for its die.
 * - `declenches`: the triggers played, in order.
 * - `reperes`: the two markers of each reportable field (§ 4.5); empty for one that has no durable state.
 */
export const schemaEtatPnj = z.strictObject({
  source: z.strictObject({ profil: z.string(), version: z.int().min(1).nullable(), catalogue: z.string().nullable() }).nullable(),
  profil: schemaProfilResolu,
  reglages,
  armes: parCle(schemaArmeEnJeu.nullable()),
  camp: z.enum(CAMPS),
  nom: z.string().min(1).max(200),
  derive: z.strictObject({ pv_max: z.int().min(1) }),
  membres: z.record(membre, z.strictObject({ pv: z.int().min(0), fuite: z.boolean() })).refine((m) => Object.keys(m).length > 0, { message: 'at least one member' }),
  ressources: parCle(z.strictObject({
    reste: z.int().min(0), max: z.int().min(1),
    engage: z.strictObject({ maintenu: z.int().min(0), scene: z.int().min(0), jour: z.int().min(0) }).optional(),
  })),
  scene_effort: z.string().nullable(),
  usages: parCle(z.strictObject({
    n: z.int().min(0), round: z.int().min(0).optional(), episode: z.string().optional(), scene: z.string().optional(), recharge: z.literal(true).optional(),
  })),
  declenches: parCle(z.strictObject({ ordre: z.int().min(1), round: z.int().min(0).optional(), episode: z.string().optional() })),
  objets: parCle(schemaObjetPnj),
  objets_depart: parCle(schemaObjetPnj),
  reperes: z.record(z.string(), z.strictObject({ seance: z.unknown(), fiche: z.unknown() })),
});
/** The state of an NPC in a session (§ 6.5). */
export type EtatPnj = z.infer<typeof schemaEtatPnj>;

/** The share of the package the module reads: the profiles AS THE CATALOGUE STORES THEM, and the weapons they may name. */
export interface ContextePnj {
  /** The version of the catalogue, `null` when it has none. */
  catalogue?: string | null;
  profils?: Readonly<Record<string, { nom: string; version?: number; donnees: Profil }>>;
  /** Absent: the game system has no equipment catalogue. */
  armes?: Readonly<Record<string, ArmeLue>>;
}

/**
 * The start of an NPC (§ 4.2): the key of a profile, or a whole profile for an improvised one (often a `base` and two
 * figures); how many, under what name, on whose side; what this encounter adjusts; what it kept from the last session.
 */
export const schemaAmorcePnj = z.strictObject({
  profil: z.union([z.string().min(1).max(64), schemaProfil]),
  nombre: z.int().min(1).max(MEMBRES_MAX).optional(),
  nom: z.string().trim().min(1).max(200).optional(),
  camp: z.enum(CAMPS).optional(),
  ajustements: schemaAjustementsProfil.optional(),
  durable: schemaDurablePnj.optional(),
});
export type AmorcePnj = z.infer<typeof schemaAmorcePnj>;

/**
 * The other start: one member taken out of a squad to be kept beyond its fight (§ 4.1, `participant_garder`). The core hands
 * the key of the member and the state of its squad as it is.
 */
export const schemaAmorceMembrePnj = z.strictObject({ membre, escouade: z.string().min(1), etat: z.unknown() });
/**
 * That member, alone: what it has left, what was set and played for its squad, and none of the objects, which stay with the
 * squad. It is nobody of the lore and no line of the catalogue any more, so that it may get a sheet of its own.
 */
function membreSeul(a: z.infer<typeof schemaAmorceMembrePnj>): { etat: EtatPnj } | { raison: string } {
  const e = schemaEtatPnj.safeParse(a.etat);
  const m = e.success ? e.data.membres[a.membre] : undefined;
  if (!e.success || !m) return { raison: `Le membre « ${a.membre} » n'est pas dans ce groupe.` };
  return { etat: {
    ...e.data, source: null, profil: { ...e.data.profil, fiche: null }, nom: `${e.data.nom} (${a.membre})`.slice(0, 200),
    membres: { m1: m }, objets: {}, objets_depart: {}, reperes: {},
  } };
}

/** The key a profile without a name of its own takes while it is resolved: no key of a catalogue can be it. */
const IMPROVISE = '';

const lectureDe = (ctx: ContextePnj): LectureResolution => ({
  profil: (k) => (ctx.profils && Object.hasOwn(ctx.profils, k) ? migrerProfil(ctx.profils[k]!.donnees) : null),
  arme: (k) => (ctx.armes === undefined ? undefined : Object.hasOwn(ctx.armes, k) ? ctx.armes[k]! : null),
});

const echapper = (chemin: string): string => chemin.replace(/~/g, '~0').replace(/\//g, '~1');
/** Where the two markers of a reportable field are (§ 4.5): the path of the field is ONE segment. */
export const cheminRepere = (chemin: string): string => `/reperes/${echapper(chemin)}`;

/** The reportable fields of a named NPC (§ 6.5): their path in the state, and what the durable state keeps of each. */
export const champsReportables = (e: Pick<EtatPnj, 'ressources'>): string[] =>
  ['/membres/m1/pv', ...Object.keys(e.ressources).map((k) => `/ressources/${k}/reste`), '/objets'];

/** Whether an NPC keeps a durable state (§ 6.5): it comes from a profile that IS a character of the lore, and it is alone. */
export const estNomme = (e: Pick<EtatPnj, 'source' | 'profil' | 'membres'>): boolean =>
  e.source !== null && e.profil.fiche !== null && Object.keys(e.membres).length === 1;

/** The durable state of an NPC nothing was ever kept of: unharmed (§ 6.5 « Absent : intact »). */
export const durableIntact = (p: ProfilResolu): DurablePnj => ({
  pv: pvDeProfil(p), objets: {}, ressources: Object.fromEntries(Object.entries(p.ressources).map(([k, r]) => [k, r.depart!])),
});

/**
 * The state an NPC starts with, or why there is none. The profile is resolved from the share of the package, so that an NPC
 * can come in without a connection.
 */
export function naissancePnj(brut: unknown, ctx: ContextePnj): { etat: EtatPnj } | { raison: string } {
  const sorti = schemaAmorceMembrePnj.safeParse(brut);
  if (sorti.success) return membreSeul(sorti.data);
  const lu = schemaAmorcePnj.safeParse(brut);
  if (!lu.success) return { raison: `Ce départ de PNJ n'est pas lisible : ${lu.error.issues[0]!.path.join('.')}` };
  const a = lu.data;
  const duCatalogue = typeof a.profil === 'string' ? a.profil : null;
  const ligne = duCatalogue !== null && ctx.profils && Object.hasOwn(ctx.profils, duCatalogue) ? ctx.profils[duCatalogue]! : null;
  const profil = typeof a.profil === 'string' ? ligne && migrerProfil(ligne.donnees) : a.profil;
  if (!profil) return { raison: `Le profil « ${duCatalogue} » n'est pas dans cette séance.` };
  const r = resoudreProfil(duCatalogue ?? IMPROVISE, profil, lectureDe(ctx), a.ajustements);
  if ('faute' in r) return { raison: `Ce profil ne se résout pas (${r.faute.champ} : ${r.faute.raison}).` };
  const p = r.resolu;
  const pv = pvDeProfil(p);
  const nombre = a.nombre ?? p.escouade?.defaut ?? 1;
  const intact = durableIntact(p);
  // What was kept is read under the profile of today: hit points above the maximum come down to it, a resource that is gone is left out.
  const garde = a.durable && {
    pv: Math.min(a.durable.pv, pv), objets: a.durable.objets,
    ressources: Object.fromEntries(Object.entries(p.ressources).map(([k, x]) => [k, Math.min(a.durable!.ressources[k] ?? x.depart!, x.max)])),
  };
  const d = nombre === 1 && garde ? garde : intact;
  const etat: EtatPnj = {
    source: duCatalogue === null ? null : { profil: duCatalogue, version: ligne!.version ?? null, catalogue: ctx.catalogue ?? null },
    profil: p, reglages: {}, armes: {}, camp: a.camp ?? 'ennemi', nom: a.nom ?? ligne?.nom ?? 'PNJ',
    derive: { pv_max: pv },
    membres: Object.fromEntries(Array.from({ length: nombre }, (_, i) => [`m${i + 1}`, { pv: d.pv, fuite: false }])),
    ressources: Object.fromEntries(Object.entries(p.ressources).map(([k, x]) => [k, {
      reste: d.ressources[k]!, max: x.max, ...(x.genre === 'effort' ? { engage: { maintenu: 0, scene: 0, jour: 0 } } : {}),
    }])),
    scene_effort: null, usages: {}, declenches: {}, objets: d.objets, objets_depart: d.objets, reperes: {},
  };
  if (estNomme(etat)) {
    const vu: Record<string, unknown> = { '/membres/m1/pv': d.pv, '/objets': d.objets, ...Object.fromEntries(Object.entries(d.ressources).map(([k, n]) => [`/ressources/${k}/reste`, n])) };
    etat.reperes = Object.fromEntries(champsReportables(etat).map((c) => [c, { seance: vu[c], fiche: vu[c] }]));
  }
  return { etat };
}

// ---- reading an NPC in play ----

/** The members in the order they are hit: `m1`, `m2`… */
export const membresDe = (e: Pick<EtatPnj, 'membres'>): string[] => Object.keys(e.membres).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
/** The members standing: they have hit points and have not fled. They shoot, and they are hit first. */
export const debout = (e: Pick<EtatPnj, 'membres'>): string[] => membresDe(e).filter((m) => e.membres[m]!.pv > 0 && !e.membres[m]!.fuite);
/** The triggers already played, in the order they were. */
export const declenchesDe = (e: Pick<EtatPnj, 'declenches'>): string[] =>
  Object.keys(e.declenches).sort((a, b) => e.declenches[a]!.ordre - e.declenches[b]!.ordre);

/** The figures and the actions of an NPC as they are NOW: its profile, then the triggers played, then what the GM set. */
export interface ProfilEnJeu {
  dv: number; ca: number; attaque: number; bonus_degats: number;
  deplacement_m: number | null; moral: number | null; competence: number | null;
  sauvegardes: ProfilResolu['sauvegardes'];
  tactique: string | null; note: string | null;
  /** The actions at hand, in order: neither those a trigger has yet to bring or took away, nor a weapon taken away. */
  actions: ({ cle: string } & ActionResolue)[];
}

/** Reads the profile in play (§ 6.2 « Phases », § 5.3 `regler`). An action states its own `toucher` when it has one; it wins over `attaque`. */
export function profilEnJeu(e: EtatPnj): ProfilEnJeu {
  const { dv, ca, attaque, bonus_degats, deplacement_m, moral, competence, tactique, note, sauvegardes, actions } = e.profil;
  const p: ProfilEnJeu = { dv, ca, attaque, bonus_degats, deplacement_m, moral, competence, tactique, note, sauvegardes, actions: [] };
  const actives = new Set(Object.keys(actions).filter((k) => actions[k]!.actif !== false));
  for (const k of declenchesDe(e)) {
    const d = e.profil.declencheurs[k];
    if (!d) continue;
    Object.assign(p, d.change);
    if (d.tactique !== undefined) p.tactique = d.tactique;
    for (const a of d.active ?? []) actives.add(a);
    for (const a of d.retire ?? []) actives.delete(a);
  }
  Object.assign(p, e.reglages);
  const rang = Object.keys(actions).length;
  const toutes = Object.entries(actions).filter(([k]) => actives.has(k) && e.armes[k] !== null)
    .map(([k, a]) => (e.armes[k] ? { ...donnee(e.armes[k]!), ordre: a.ordre, cle: k } : { ...a, cle: k }));
  const ajoutees = Object.keys(e.armes).filter((k) => e.armes[k] && !Object.hasOwn(actions, k)).sort()
    .map((k, i) => ({ ...donnee(e.armes[k]!), ordre: rang + i, cle: k }));
  p.actions = [...toutes, ...ajoutees].sort((a, b) => a.ordre - b.ordre);
  return p;
}
/** A weapon given in play, as an action: it takes the bonuses of the one who holds it. */
const donnee = (a: ArmeEnJeu): Omit<Extract<ActionResolue, { t: 'arme' }>, 'ordre'> => ({
  nom: a.nom, t: 'arme', arme: a.arme ?? '', degats: a.degats, moment: 'action', actif: true, avec_bonus: true, fois: a.fois ?? 1, par: 'membre',
  ...(a.toucher === undefined ? {} : { toucher: a.toucher }), ...(a.portee_m === undefined ? {} : { portee_m: a.portee_m }),
});

/** Where an action or a trigger is played: the episode, its round, the scene. */
export interface MomentPnj { round?: number; episode?: string; scene?: string }

const nombre = (espace: string, chemin: string, delta: number, bornes: EcartNombre['bornes']): Ecart => ({ espace, chemin, g: 'nombre', delta, ...(bornes ? { bornes } : {}) });
const valeur = (espace: string, chemin: string, apres?: unknown): Ecart => ({ espace, chemin, g: 'valeur', ...(apres === undefined ? {} : { apres }) });
const BORNES_PV: EcartNombre['bornes'] = [0, { chemin: '/derive/pv_max' }];
const bornesReste = (k: string): EcartNombre['bornes'] => [0, { chemin: `/ressources/${k}/max` }];

/** What a blow does: its deltas, who took it, what the reserves absorbed, the hit points really lost, and whether the member fell. */
export interface Coup { ecarts: Ecart[]; membre: string; absorbe: number; perdu: number; tombe: boolean; mesures: Mesure[] }

/**
 * A blow of `degats` on an NPC (§ 5.3, § 6.3): the reserves that absorb take it first, in the order of the profile, then ONE
 * member: the one named, else the first standing. What is beyond its hit points is lost, never carried to the next one.
 * `null` when nobody can take it. The measure counts the loss (§ 3.8): `rang` is that of the first delta in its entry.
 */
export function coup(e: EtatPnj, participant: string, degats: number, cible: { membre?: string; sujet?: string; rang?: number } = {}): Coup | null {
  const vise = cible.membre ?? debout(e)[0];
  const m = vise === undefined ? undefined : e.membres[vise];
  if (vise === undefined || !m || m.pv <= 0 || degats <= 0) return null;
  const espace = `entite:${participant}`;
  const ecarts: Ecart[] = [];
  let reste = degats;
  for (const [k, r] of Object.entries(e.profil.ressources).sort(([, a], [, b]) => a.ordre - b.ordre)) {
    const pris = r.absorbe ? Math.min(reste, e.ressources[k]?.reste ?? 0) : 0;
    if (pris === 0) continue;
    ecarts.push(nombre(espace, `/ressources/${k}/reste`, -pris, bornesReste(k)));
    reste -= pris;
  }
  const perdu = Math.min(reste, m.pv);
  const mesures: Mesure[] = [];
  if (reste > 0) {
    mesures.push({ nom: MESURE_PV_PERDUS, valeur: perdu, ...(cible.sujet === undefined ? {} : { sujet: cible.sujet }), cible: participant, ecart: (cible.rang ?? 0) + ecarts.length });
    ecarts.push(nombre(espace, `/membres/${vise}/pv`, -reste, BORNES_PV));
  }
  return { ecarts, membre: vise, absorbe: degats - reste, perdu, tombe: perdu === m.pv, mesures };
}

/**
 * The deltas that set figures of an NPC (§ 5.3 `regler`, § 5.2 the settings an encounter gives to one already in the session).
 * Changing the hit dice moves the maximum by round(4.5 × new) − round(4.5 × old): a wounded member keeps at least one
 * point, a dead one stays dead.
 */
export function ecartsReglages(e: EtatPnj, participant: string, r: AjustementsProfil & Pick<Profil, 'competence'>): Ecart[] {
  const espace = `entite:${participant}`;
  const { pv_fixe, ...figures } = r;
  const ecarts = Object.entries(figures).filter(([, v]) => v !== undefined).map(([k, v]) => valeur(espace, `/reglages/${k}`, v));
  const avant = profilEnJeu(e).dv;
  const max = pv_fixe ?? (r.dv === undefined ? e.derive.pv_max : e.derive.pv_max + pvParDV(r.dv) - pvParDV(avant));
  return [...ecarts, ...ecartsMaximum(e, espace, max)];
}
function ecartsMaximum(e: EtatPnj, espace: string, voulu: number): Ecart[] {
  const max = Math.max(1, voulu);
  const bouge = max - e.derive.pv_max;
  if (bouge === 0) return [];
  return [
    valeur(espace, '/derive/pv_max', max),
    ...membresDe(e).flatMap((k) => {
      const pv = e.membres[k]!.pv;
      const delta = pv === 0 ? 0 : Math.max(1, pv + bouge) - pv;
      return delta === 0 ? [] : [nombre(espace, `/membres/${k}/pv`, delta, BORNES_PV)];
    }),
  ];
}

/** Why an action cannot be played now, `null` when it can: not at hand, waiting for its die, used up, or no longer affordable. */
export function empechement(e: EtatPnj, action: string, ou: MomentPnj = {}): { code: string; raison: string } | null {
  const a = profilEnJeu(e).actions.find((x) => x.cle === action);
  if (!a) return { code: 'action_indisponible', raison: 'Cette action n\'est pas disponible.' };
  const u = e.usages[action];
  if (u?.recharge) return { code: 'action_en_recharge', raison: `${a.nom} attend sa recharge.` };
  if (a.limite && usagesComptes(e, action, a.limite.par, ou) >= a.limite.usages) return { code: 'action_epuisee', raison: `${a.nom} a déjà servi.` };
  const court = (a.couts ?? []).find((c) => (e.ressources[c.ressource]?.reste ?? 0) < c.montant);
  return court ? { code: 'ressource_insuffisante', raison: `${a.nom} coûte plus qu'il ne reste.` } : null;
}
/** How often an action was used in the period that counts: an older round, fight or scene no longer does. `jour` never ends alone. */
function usagesComptes(e: EtatPnj, action: string, par: 'round' | 'combat' | 'scene' | 'jour', ou: MomentPnj): number {
  const u = e.usages[action];
  if (!u) return 0;
  const memeCombat = u.episode === ou.episode;
  const compte = par === 'jour' || (par === 'scene' ? u.scene === ou.scene : par === 'combat' ? memeCombat : memeCombat && u.round === ou.round);
  return compte ? u.n : 0;
}
/** The deltas of what an action costs (§ 6.3): its resources, engaged or spent, and one more use. Its effects are not here. */
export function ecartsAction(e: EtatPnj, participant: string, action: string, ou: MomentPnj = {}): Ecart[] {
  const espace = `entite:${participant}`;
  const a = profilEnJeu(e).actions.find((x) => x.cle === action);
  if (!a) return [];
  const couts = a.couts ?? [];
  const ecarts = couts.flatMap((c) => ecartsRessource(e, espace, c.ressource, -c.montant, c.engagement));
  if (couts.length > 0 && ou.scene !== undefined) ecarts.push(valeur(espace, '/scene_effort', ou.scene));
  const recharge = 'recharge' in a && a.recharge !== undefined;
  if (a.limite || recharge) {
    ecarts.push(valeur(espace, `/usages/${action}`, {
      n: (a.limite ? usagesComptes(e, action, a.limite.par, ou) : 0) + 1, ...sansVide(ou), ...(recharge ? { recharge: true } : {}),
    }));
  }
  return ecarts;
}
const sansVide = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

function ecartsRessource(e: EtatPnj, espace: string, k: string, delta: number, engagement?: 'maintenu' | 'scene' | 'jour'): Ecart[] {
  const engage = e.ressources[k]?.engage;
  const engages = engagement && engage ? Math.max(-delta, -engage[engagement]) : 0;
  return [
    nombre(espace, `/ressources/${k}/reste`, delta, bornesReste(k)),
    ...(engages === 0 ? [] : [nombre(espace, `/ressources/${k}/engage/${engagement!}`, engages, [0, { chemin: `/ressources/${k}/max` }])]),
  ];
}

/** The deltas of a trigger that is played (§ 6.2): it is noted, and `profilEnJeu` does the rest. Its effects are proposed, never here. */
export function ecartsDeclencheur(e: EtatPnj, participant: string, declencheur: string, ou: MomentPnj = {}): Ecart[] {
  const ordre = Math.max(0, ...Object.values(e.declenches).map((d) => d.ordre)) + 1;
  return [valeur(`entite:${participant}`, `/declenches/${declencheur}`, sansVide({ ordre, round: ou.round, episode: ou.episode }))];
}
type MomentDeclencheur = Extract<Declencheur['quand'], { t: 'debut_combat' | 'debut_de_tour' | 'touche' | 'allie_a_terre' | 'premiere_perte' }>['t'];
/**
 * The triggers reached and not played yet (§ 6.2, § 6.3): those the state shows (hit points and headcount AT the fraction or
 * under it, a first loss), and those of the moment the fight names. They are to be PROPOSED: nothing applies alone.
 */
export function declencheursAtteints(e: EtatPnj, quand: { moment?: MomentDeclencheur; round?: number } = {}): string[] {
  const tous = Object.keys(e.membres).length;
  const la = debout(e).length;
  if (la === 0) return [];
  const pv = membresDe(e).reduce((n, m) => n + (e.membres[m]!.fuite ? 0 : e.membres[m]!.pv), 0);
  const sous = (reste: number, plein: number, fraction: number) => reste < plein && reste <= plein * fraction;
  return Object.entries(e.profil.declencheurs).sort(([, a], [, b]) => a.ordre - b.ordre).filter(([k, d]) => {
    if (d.une_fois !== false && Object.hasOwn(e.declenches, k)) return false;
    const q = d.quand;
    if (q.t === 'round') return q.n === quand.round;
    if (q.t === 'pv_sous') return sous(pv, e.derive.pv_max * tous, q.fraction);
    if (q.t === 'effectif_sous') return sous(la, tous, q.fraction);
    return q.t === 'premiere_perte' ? la < tous : q.t === quand.moment;
  }).map(([k]) => k);
}

// ---- the commands ----

const delta = z.int().min(-999).max(999).refine((n) => n !== 0, { message: 'not zero' });
const ENGAGEMENTS = ['maintenu', 'scene', 'jour'] as const;

/** The commands of an NPC (§ 5.3), all of them the GM's: `durable` is the only one the model does not name. */
export const commandesPnj = {
  pv: { forme: 1, schema: z.strictObject({ membre: membre.optional(), delta }) },
  fuite: { forme: 1, schema: z.strictObject({ membre: membre.optional(), en_fuite: z.boolean() }) },
  ressource: { forme: 1, schema: z.strictObject({ cle, delta, engagement: z.enum(ENGAGEMENTS).optional() }) },
  camp: { forme: 1, schema: z.strictObject({ camp: z.enum(CAMPS) }) },
  regler: {
    forme: 1,
    schema: z.strictObject({
      ca: schemaProfil.shape.ca, dv: schemaProfil.shape.dv, bonus_degats: schemaProfil.shape.bonus_degats,
      toucher: schemaProfil.shape.attaque, moral: schemaProfil.shape.moral, competence: schemaProfil.shape.competence,
    }).refine((d) => Object.values(d).some((v) => v !== undefined), { message: 'nothing to set' }),
  },
  arme: { forme: 1, schema: z.strictObject({ cle, arme: schemaArmeEnJeu.nullable() }) },
  objet: { forme: 1, schema: z.strictObject({ cle, objet: schemaObjetPnj.nullable() }) },
  comme_au_depart: { forme: 1, schema: z.strictObject({}) },
  /** Notes a durable action (§ 4.6), to be listed at the report: it joins, it is dead, or it deserves a sheet (its key, its name). */
  durable: {
    forme: 1,
    schema: z.strictObject({
      action: z.enum(['rejoint', 'mort', 'creer_fiche']), membre: membre.optional(), cle: cle.optional(), nom: z.string().trim().min(1).max(200).optional(),
    }).refine((d) => (d.action === 'creer_fiche') === (d.cle !== undefined && d.nom !== undefined) && (d.action === 'creer_fiche' || (d.cle === undefined && d.nom === undefined)) && (d.membre === undefined || d.action === 'mort'),
      { message: 'the fields of another action' }),
  },
} as const satisfies Record<string, DefCommande>;

/** The durable actions of an NPC (§ 4.4, § 4.6). Only `creer_fiche` can be played by the tool; the two others are the GM's to do. */
export const durablesPnj = {
  rejoint: { forme: 1, schema: z.strictObject({ type: z.literal('rejoint') }) },
  mort: { forme: 1, schema: z.strictObject({ type: z.literal('mort'), membre: membre.optional() }) },
  creer_fiche: { forme: 1, schema: z.strictObject({ type: z.literal('creer_fiche'), cle, nom: z.string().min(1).max(200) }) },
} as const;

type Donnees<K extends keyof typeof commandesPnj> = z.infer<(typeof commandesPnj)[K]['schema']>;
/** What a command decides: its deltas and what its sentence says; the rest is the same for all of them. */
type Effet = { ecarts: Ecart[]; dit: Record<string, unknown>; mesures?: Mesure[]; durables?: EntreeDecidee['durables'] };
type Issue = Effet | { refus: { code: string; raison: string; champ?: string } };
const refuser = (code: string, raison: string, champ?: string): Issue => ({ refus: { code, raison, ...(champ === undefined ? {} : { champ }) } });

const DECISIONS: { [K in keyof typeof commandesPnj]: (e: EtatPnj, d: Donnees<K>, qui: string, ou: Ou) => Issue } = {
  pv: (e, d, qui) => {
    if (d.membre !== undefined && !e.membres[d.membre]) return refuser('membre_inconnu', 'Ce membre n\'est pas dans le groupe.', 'membre');
    if (d.delta < 0) {
      const c = coup(e, qui, -d.delta, { ...(d.membre === undefined ? {} : { membre: d.membre }) });
      if (!c) return refuser('personne_debout', 'Il n\'y a plus personne à toucher.', 'membre');
      return { ecarts: c.ecarts, mesures: c.mesures, dit: { membre: c.membre, perdu: c.perdu, absorbe: c.absorbe, tombe: c.tombe } };
    }
    // A heal goes to the first wounded standing, then to the first one down; never to one who has fled, unless it is named.
    const max = e.derive.pv_max;
    const soigne = d.membre ?? debout(e).find((m) => e.membres[m]!.pv < max) ?? membresDe(e).find((m) => e.membres[m]!.pv === 0 && !e.membres[m]!.fuite);
    const rendu = soigne === undefined ? 0 : Math.min(d.delta, max - e.membres[soigne]!.pv);
    if (rendu <= 0) return refuser('rien_a_soigner', 'Personne n\'a de points de vie à récupérer.', 'membre');
    return {
      ecarts: [nombre(`entite:${qui}`, `/membres/${soigne!}/pv`, d.delta, BORNES_PV)],
      mesures: [{ nom: MESURE_PV_RENDUS, valeur: rendu, cible: qui, ecart: 0 }], dit: { membre: soigne, rendu },
    };
  },
  fuite: (e, d, qui) => {
    if (d.membre !== undefined && !e.membres[d.membre]) return refuser('membre_inconnu', 'Ce membre n\'est pas dans le groupe.', 'membre');
    const vises = d.membre !== undefined ? [d.membre] : d.en_fuite ? debout(e) : membresDe(e).filter((m) => e.membres[m]!.fuite);
    if (vises.length === 0) return refuser('personne_concerne', d.en_fuite ? 'Il n\'y a plus personne debout.' : 'Personne n\'a fui.');
    return { ecarts: vises.map((m) => valeur(`entite:${qui}`, `/membres/${m}/fuite`, d.en_fuite)), dit: { membres: vises, en_fuite: d.en_fuite } };
  },
  ressource: (e, d, qui, ou) => {
    const r = e.ressources[d.cle];
    if (!r) return refuser('ressource_inconnue', 'Ce PNJ n\'a pas cette ressource.', 'cle');
    if (d.engagement !== undefined && !r.engage) return refuser('engagement_sans_effort', 'Seul l\'Effort s\'engage.', 'engagement');
    if (d.delta < 0 && r.reste < -d.delta) return refuser('ressource_insuffisante', 'Il n\'en reste pas assez.', 'delta');
    // What is engaged elsewhere is not free: a point comes back from where it is, or from what was spent for good.
    const engage = r.engage ? r.engage.maintenu + r.engage.scene + r.engage.jour - (d.engagement ? r.engage[d.engagement] : 0) : 0;
    const delta = Math.min(d.delta, r.max - r.reste - engage);
    if (delta === 0) return refuser('ressource_pleine', 'Il n\'y a rien à rendre.', 'delta');
    return {
      ecarts: [...ecartsRessource(e, `entite:${qui}`, d.cle, delta, d.engagement), ...(delta < 0 && ou.scene !== undefined ? [valeur(`entite:${qui}`, '/scene_effort', ou.scene)] : [])],
      dit: { ressource: e.profil.ressources[d.cle]?.nom ?? d.cle, delta },
    };
  },
  camp: (_e, d, qui) => ({ ecarts: [valeur(`entite:${qui}`, '/camp', d.camp)], dit: { camp: d.camp } }),
  regler: (e, d, qui) => {
    const { toucher, ...reste } = d;
    return { ecarts: ecartsReglages(e, qui, { ...reste, ...(toucher === undefined ? {} : { attaque: toucher }) }), dit: { ...d } };
  },
  arme: (e, d, qui) => {
    const du = e.profil.actions[d.cle];
    if (du && du.t !== 'arme' && du.t !== 'naturelle') return refuser('pas_une_arme', 'Cette action n\'est pas une arme.', 'cle');
    if (!d.arme && !du && !e.armes[d.cle]) return refuser('arme_inconnue', 'Ce PNJ n\'a pas cette arme.', 'cle');
    return {
      ecarts: [valeur(`entite:${qui}`, `/armes/${d.cle}`, d.arme ?? (du ? null : undefined))],
      dit: { arme: d.arme?.nom ?? e.armes[d.cle]?.nom ?? du?.nom ?? d.cle, retiree: d.arme === null },
    };
  },
  objet: (e, d, qui) => {
    if (!d.objet && !e.objets[d.cle]) return refuser('objet_inconnu', 'Ce PNJ n\'a pas cet objet.', 'cle');
    return { ecarts: [valeur(`entite:${qui}`, `/objets/${d.cle}`, d.objet ?? undefined)], dit: { objet: d.objet?.nom ?? e.objets[d.cle]!.nom, qte: d.objet?.qte ?? 0 } };
  },
  comme_au_depart: (e, _d, qui) => {
    const espace = `entite:${qui}`;
    return {
      ecarts: [
        valeur(espace, '/reglages', {}), valeur(espace, '/armes', {}), valeur(espace, '/objets', e.objets_depart),
        ...ecartsMaximum(e, espace, e.derive.pv_max + pvParDV(e.profil.dv) - pvParDV(profilEnJeu(e).dv)),
      ],
      dit: {},
    };
  },
  durable: (e, d, qui) => {
    if (d.membre !== undefined && !e.membres[d.membre]) return refuser('membre_inconnu', 'Ce membre n\'est pas dans le groupe.', 'membre');
    if (d.action === 'creer_fiche' && e.source !== null) return refuser('deja_un_profil', 'Ce PNJ vient déjà d\'un profil du catalogue.', 'action');
    const { action, ...reste } = d;
    return { ecarts: [], durables: [{ n: 1, participant: qui, forme: durablesPnj[action].forme, action: { type: action, ...reste } }], dit: { ...d } };
  },
};

function decider(l: Lecture<ContextePnj>, c: Commande): Decision {
  const etat = c.espace === undefined ? undefined : l.etat<EtatPnj>(c.espace);
  if (c.espace === undefined || !etat) return { refus: { code: 'espace_inconnu', raison: 'Ce PNJ n\'est pas dans la séance.' } };
  const nom = c.sorte.slice(c.sorte.indexOf(':') + 1) as keyof typeof commandesPnj;
  const qui = c.espace.slice('entite:'.length);
  const issue = (DECISIONS[nom] as (e: EtatPnj, d: unknown, qui: string, ou: Ou) => Issue)(etat, c.donnees, qui, c.ou);
  if ('refus' in issue) return issue;
  const { dit, ...reste } = issue;
  return { entrees: [{
    sorte: c.sorte, forme: c.forme, regles: pnj.regles, donnees: c.donnees, annulable: 'toujours', ...reste,
    dit: { modele: `swn.pnj.${nom}`, donnees: { qui, ...dit } },
    ...(c.remplace === undefined ? {} : { remplace: c.remplace }), ...(c.cause === undefined ? {} : { cause: c.cause }),
  }] };
}

/**
 * What the app suggests for an NPC (§ 4.1 `scene_effort`, § 6.3): once the scene has changed, to give back the Effort
 * engaged for the scene, and what the profile says comes back with a scene.
 */
function propositions(l: Lecture<ContextePnj>, espace: string): Proposition[] {
  const e = l.etat<EtatPnj>(espace);
  const scene = l.etat<EtatFil>('fil')?.scene ?? null;
  if (!e || e.scene_effort === null || scene === null || scene === e.scene_effort) return [];
  return Object.entries(e.ressources).flatMap(([k, r]) => {
    const p = e.profil.ressources[k];
    const libre = r.max - r.reste - (r.engage ? r.engage.maintenu + r.engage.jour : 0);
    const rendre = p?.recharge === 'scene' ? libre : r.engage?.scene ?? 0;
    if (rendre <= 0) return [];
    return [{
      cle: `rendre.${k}`, dit: { modele: 'swn.pnj.rendre', donnees: { qui: espace.slice('entite:'.length), ressource: p?.nom ?? k, n: rendre } },
      commande: { sorte: `${MODULE_PNJ}:ressource`, forme: 1, espace, donnees: { cle: k, delta: rendre, ...(r.engage ? { engagement: 'scene' } : {}) } },
    }];
  });
}

const pluriel = (n: number, un: string, plusieurs = `${un}s`): string => `${n} ${n > 1 ? plusieurs : un}`;
const CAMP: Record<Camp, string> = { ennemi: 'dans le camp adverse', allie: 'avec l\'équipage', neutre: 'à l\'écart des camps' };
const REGLAGE: Record<string, string> = { ca: 'CA', dv: 'DV', bonus_degats: 'bonus aux dégâts', toucher: 'toucher', moral: 'moral', competence: 'compétence' };

/** The sentences of the journal (§ 3.8): the same on the screen and for an agent. An NPC with no name is « Le PNJ ». */
export function direPnj(dit: Dit, noms: Noms): string {
  // What `DECISIONS` wrote, command by command; the reader of a sentence is as loose as the data it reads.
  const d = dit.donnees as Record<string, any>;
  const qui = noms[d.qui] ?? 'Le PNJ';
  switch (dit.modele.slice('swn.pnj.'.length)) {
    case 'pv': {
      if (d.rendu !== undefined) return `${qui} récupère ${d.rendu} PV.`;
      const { perdu, absorbe } = d;
      return `${qui} : ${perdu > 0 || absorbe === 0 ? pluriel(perdu, 'PV perdu', 'PV perdus') : 'aucun PV perdu'}${absorbe > 0 ? `, ${pluriel(absorbe, 'absorbé')}` : ''}${d.tombe ? ', hors de combat' : ''}.`;
    }
    case 'fuite': return d.en_fuite ? `${qui} : ${pluriel(d.membres.length, 'membre')} en fuite.` : `${qui} : ${pluriel(d.membres.length, 'membre revient', 'membres reviennent')}.`;
    case 'ressource': return `${qui} : ${d.ressource} ${d.delta > 0 ? '+' : '−'}${Math.abs(d.delta)}.`;
    case 'rendre': return `${qui} : rendre ${d.n} (${d.ressource}), la scène a changé.`;
    case 'camp': return `${qui} est ${CAMP[d.camp as Camp]}.`;
    case 'regler': return `${qui} : ${Object.entries(d).filter(([k, v]) => k in REGLAGE && v !== undefined).map(([k, v]) => `${REGLAGE[k]} ${v === null ? 'jamais testé' : String(v)}`).join(', ')}.`;
    case 'arme': return d.retiree ? `${qui} n'a plus cette arme : ${d.arme}.` : `${qui} a une arme : ${d.arme}.`;
    case 'objet': return d.qte > 0 ? `${qui} porte ${d.objet} (${d.qte}).` : `${qui} n'a plus ${d.objet}.`;
    case 'comme_au_depart': return `${qui} est comme au départ, sauf ses PV.`;
    case 'durable': return d.action === 'rejoint' ? `${qui} rejoint l'équipage : à reporter.` : d.action === 'mort' ? `${qui} est mort : à reporter.` : `${qui} mérite une fiche : « ${d.nom} ».`;
    default: return `${qui}.`;
  }
}

/** Both the fights and the GM's correction may write there; `*` is one segment. */
const ouvert = (chemin: string, ...genres: ('nombre' | 'valeur')[]): ModuleSeance['chemins'] => genres.map((g) => ({ chemin, g, mj: true, par: 'episode' }));

/** The entity module of an NPC. */
export const pnj: ModuleSeance<EtatPnj, ContextePnj> = {
  cle: MODULE_PNJ, role: 'entite', regles: 1, forme: 1,
  commandes: commandesPnj,
  chemins: [
    ...ouvert('/membres/*/pv', 'nombre'), ...ouvert('/membres/*/fuite', 'valeur'), ...ouvert('/derive/pv_max', 'nombre', 'valeur'),
    ...ouvert('/ressources/*/reste', 'nombre'), ...ouvert('/ressources/*/engage/*', 'nombre'), ...ouvert('/scene_effort', 'valeur'),
    ...ouvert('/usages/*', 'valeur'), ...ouvert('/declenches/*', 'valeur'), ...ouvert('/reglages/*', 'valeur'), ...ouvert('/armes/*', 'valeur'),
    ...ouvert('/objets/*', 'valeur'), ...ouvert('/camp', 'valeur'), ...ouvert('/nom', 'valeur'),
    // The headcount of a squad moves with the fight (`swn/sol:effectif`): a member comes, or goes, whole.
    { chemin: '/membres/*', g: 'valeur', par: 'episode' },
  ],
  // A start that gives no NPC makes a document `valider` refuses with its reason: a module has no other way to say it.
  vide: (amorce, ctx) => {
    const r = naissancePnj(amorce, ctx ?? {});
    return ('etat' in r ? r.etat : { impossible: r.raison }) as EtatPnj;
  },
  valider: (brut) => {
    const impossible = (brut as { impossible?: unknown } | null)?.impossible;
    if (typeof impossible === 'string') return { erreur: { chemin: '/', raison: impossible } };
    const r = schemaEtatPnj.safeParse(brut);
    return r.success ? { etat: r.data } : { erreur: { chemin: `/${r.error.issues[0]!.path.map(String).join('/')}`, raison: r.error.issues[0]!.message } };
  },
  migrer: (e) => e as EtatPnj,
  decider,
  // Nothing of an NPC is public here: its portrait or its shape is seen in the episode it plays in (§ 6.5).
  vue: () => null,
  propositions,
  dire: direPnj,
  durables: durablesPnj,
};
