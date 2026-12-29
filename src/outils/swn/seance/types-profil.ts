import { z } from 'zod';

/**
 * The combat profile of an NPC or a monster (session model § 6.2): the `donnees` of an element of the catalogue nature
 * `profils` of the tool `swn/seance`, shape 1. Types and schema only: inheritance, resolution and the cross checks of the
 * catalogue (§ 6.2, last paragraph) belong to the files that use them.
 *
 * The schema has NO `cle`: the key, the name and the summary are in the envelope of the catalogue element (§ 6.1). One
 * nature for NPCs and monsters: `espece` tells them apart, the rules are the same. No string to parse but the dice formula.
 * A default of the model is NOT laid by the zod: an absent field stays absent, and its default is a constant below,
 * applied when the profile is resolved, so that an heir writes only its differences. The PUBLISHED schema still says them:
 * `default`, `description` and `uniqueItems` are metadata of the zod (`.meta()`), which the conversion carries and the
 * parsing ignores.
 *
 * Weapons and objects (§ 6.1, § 6.2 « chaque `arme`, `objet` […] désigne quelque chose qui existe »): `arme` of an action and
 * `objet` of a loot line are keys of the equipment catalogue of ANOTHER tool, `swn/personnages`. Neither this schema nor
 * `contribution.jets` (which checks the key of a cited roll, and nothing else) can see that catalogue. The check belongs
 * to the SERVICE that writes and resolves the profiles, which reads the catalogue of `swn/personnages` through that
 * tool's own functions; a key it cannot check then, or that is gone later, is listed in `manques`.
 */

/** The id of the published schema of a profile, shape 1 (§ 6.2). */
export const ID_SCHEMA_PROFIL = 'kanevas:swn/seance/profil/1';
/** The name of the catalogue nature that holds the profiles (§ 6.1). */
export const NATURE_PROFILS = 'profils';

/** Dice of a profile (§ 6.2 `$defs.des`): `2d6`, `1d8+2`. */
export const MOTIF_DES_PROFIL = /^[1-9][0-9]?d(2|3|4|6|8|10|12|20)([+-][0-9]{1,2})?$/;
const des = z.string().regex(MOTIF_DES_PROFIL);

/**
 * A formula (§ 6.2 `$defs.formule`): dice, or dice multiplied by something counted at the moment (members standing, points
 * spent, targets).
 */
export const schemaFormule = z.union([
  des,
  z.strictObject({ des, par: z.enum(['membre_debout', 'point_depense', 'cible']) }),
]);
/** Dice, alone or per something counted (§ 6.2). */
export type Formule = z.infer<typeof schemaFormule>;

/**
 * A resource of a profile (§ 6.2 `$defs.ressource`): `effort` commits (scene, day), `usages` counts, `reserve` absorbs or
 * empties. `depart` is its level at the start (absent: the maximum). `absorbe` (default false): a reserve that takes the
 * damage before the hit points.
 */
export const schemaRessource = z.strictObject({
  cle: z.string(),
  nom: z.string(),
  genre: z.enum(['effort', 'usages', 'reserve']).meta({ description: 'effort: commits (scene, day); usages: counts; reserve: absorbs or empties' }),
  max: z.int().min(1).max(99),
  depart: z.int().min(0).max(99).optional().meta({ description: 'level at the start; absent: the maximum' }),
  absorbe: z.boolean().optional().meta({ default: false, description: 'reserve: takes the damage before the hit points' }),
  recharge: z.enum(['jamais', 'round', 'combat', 'scene', 'jour']).optional(),
});
/** A resource of a profile (§ 6.2). */
export type Ressource = z.infer<typeof schemaRessource>;

/**
 * The cost of an action (§ 6.2 `$defs.cout`). For Effort, `engagement` says when the point comes back: while the effect
 * lasts, at the end of the scene, or the next day; absent: spent.
 */
export const schemaCout = z.strictObject({
  ressource: z.string(),
  montant: z.int().min(1),
  engagement: z.enum(['maintenu', 'scene', 'jour']).optional()
    .meta({ description: 'for Effort: the point comes back when the effect ends, at the end of the scene, or the next day; absent: spent' }),
});
/** What an action costs (§ 6.2). */
export type Cout = z.infer<typeof schemaCout>;

/** The save an action allows (§ 6.2 `$defs.sauvegarde`): which one, and what a success gives. */
export const schemaSauvegardeAction = z.strictObject({
  type: z.enum(['physique', 'evasion', 'mentale']),
  reussie: z.enum(['rien', 'moitie', 'effet_reduit']),
});
/** The area of an action (§ 6.2 `$defs.zone`): its shape and its size in whole metres. */
export const schemaZone = z.strictObject({
  forme: z.enum(['rayon', 'cone', 'ligne', 'contact']),
  taille_m: z.int().min(1),
});

/**
 * One effect of an action or of a trigger (§ 6.2 `$defs.effet`), told apart by `t`. Nothing applies alone: an effect is
 * PROPOSED with its dice, the GM says to whom it applies. An effect `degats` without a formula is refused.
 */
export const schemaEffetProfil = z.discriminatedUnion('t', [
  z.strictObject({ t: z.literal('degats'), formule: schemaFormule }),
  z.strictObject({ t: z.literal('soin'), formule: schemaFormule, qui: z.enum(['soi', 'cible']).optional() }),
  z.strictObject({
    t: z.literal('etat'), cle: z.string(), nom: z.string(), dit: z.string().max(300).optional(),
    duree: z.strictObject({
      rounds: z.int().min(1).optional(),
      fin: z.enum(['debut_tour_cible', 'fin_tour_cible', 'fin_tour_source', 'combat', 'scene']).optional(),
    }).optional(),
    modificateurs: z.array(z.strictObject({
      sur: z.enum(['ca', 'toucher', 'degats', 'deplacement', 'sauvegarde', 'action']), valeur: z.int(),
    })).max(6).optional(),
  }),
  z.strictObject({ t: z.literal('invocation'), profil: z.string(), nombre: z.union([z.int().min(1).max(30), des]) }),
  z.strictObject({ t: z.literal('ressource'), ressource: z.string(), delta: z.int() }),
  z.strictObject({ t: z.literal('texte'), dit: z.string().max(500) }),
]);
/** One effect of a profile (§ 6.2). */
export type EffetProfil = z.infer<typeof schemaEffetProfil>;

/** The fields every action carries (§ 6.2, « Communs à tous »). */
const communs = {
  cle: z.string(),
  nom: z.string(),
  texte: z.string().max(500).optional(),
  moment: z.enum(['action', 'reaction', 'gratuit', 'passif']).optional().meta({ default: 'action' }),
  actif: z.boolean().optional().meta({ default: true, description: 'false: becomes available only through a trigger' }),
};
const couts = z.array(schemaCout).max(4);
const limite = z.strictObject({ usages: z.int().min(1), par: z.enum(['round', 'combat', 'scene', 'jour']) });
const recharge = z.strictObject({ faces: z.literal([4, 6, 8, 10, 12, 20]), seuil: z.int().min(2) })
  .meta({ description: 'unavailable after use; one die at the start of its turn, available again when the die reaches the threshold' });
const effets = z.array(schemaEffetProfil).max(8);
const fois = z.int().min(1).max(9).optional().meta({ default: 1, description: 'per round and per member' });
const par = z.enum(['membre', 'escouade']).optional()
  .meta({ default: 'membre', description: 'escouade: one roll for the whole squad; membre: one shot per standing member' });
const portee = z.int().min(0);
const arme = z.string().meta({ description: 'key of the equipment catalogue; damage = the dice of the weapon + bonus_degats' });
const toucher = z.int().optional().meta({ description: 'replaces `attaque` for this action' });
const avecBonus = z.boolean().optional().meta({ default: true, description: 'adds bonus_degats' });
const serie = z.array(z.string()).min(2).max(6).meta({ description: 'keys of actions done in a row' });

/**
 * One action of a profile (§ 6.2 `$defs.action` and the table by `t`): attacks and powers in ONE list. A discriminated
 * union of strict objects: a field outside the column of its genre is refused, with its path.
 *
 * - `arme`: `arme` is a key of the equipment catalogue; damage = the weapon's dice + the profile's `bonus_degats`.
 * - `naturelle`: its own `degats`.
 * - `zone`: an area, with `degats` or `effets` (at least one).
 * - `serie`: keys of actions done in a row.
 * - `pouvoir`: `effets` and a `cible`.
 *
 * `par` (default `membre`): one shot per standing member, or ONE roll for the whole squad. `recharge`: unavailable after
 * use; one die at the start of its turn, available again when the die reaches the threshold.
 */
export const schemaActionProfil = z.discriminatedUnion('t', [
  z.strictObject({
    ...communs, t: z.literal('arme'), arme,
    toucher, fois, par, portee_m: portee.optional(),
    avec_bonus: avecBonus, couts: couts.optional(), limite: limite.optional(), effets: effets.optional(),
  }),
  z.strictObject({
    ...communs, t: z.literal('naturelle'), degats: schemaFormule,
    toucher, fois, par, portee_m: portee.optional(),
    avec_bonus: avecBonus, couts: couts.optional(), limite: limite.optional(), recharge: recharge.optional(),
    effets: effets.optional(),
  }),
  z.strictObject({
    ...communs, t: z.literal('zone'), zone: schemaZone, degats: schemaFormule.optional(), effets: effets.optional(),
    sauvegarde: schemaSauvegardeAction.optional(), portee_m: portee.optional(), avec_bonus: avecBonus,
    couts: couts.optional(), limite: limite.optional(), recharge: recharge.optional(),
  }).refine((a) => a.degats !== undefined || a.effets !== undefined, { message: 'a zone needs degats or effets', path: ['degats'] }),
  z.strictObject({
    ...communs, t: z.literal('serie'), serie,
    couts: couts.optional(), limite: limite.optional(),
  }),
  z.strictObject({
    ...communs, t: z.literal('pouvoir'), effets, cible: z.enum(['soi', 'une', 'plusieurs', 'zone', 'allies']),
    zone: schemaZone.optional(), sauvegarde: schemaSauvegardeAction.optional(), portee_m: portee.optional(),
    toucher, couts: couts.optional(), limite: limite.optional(), recharge: recharge.optional(),
  }),
]);
/** One action of a profile (§ 6.2). */
export type ActionProfil = z.infer<typeof schemaActionProfil>;

/** The defaults of an action the model writes (§ 6.2), applied at resolution, never stored. */
export const DEFAUTS_ACTION = { moment: 'action', actif: true, avec_bonus: true, fois: 1, par: 'membre' } as const;

/** What a trigger changes of the profile (§ 6.2 `declencheur.change`): a phase is a named trigger that changes, enables, removes. */
export const schemaChangeProfil = z.strictObject({
  ca: z.int().optional(),
  attaque: z.int().optional(),
  bonus_degats: z.int().optional(),
  deplacement_m: z.int().optional(),
  moral: z.int().nullable().optional(),
});

/**
 * A trigger (§ 6.2 `$defs.declencheur`): when it is reached it comes out as a PROPOSAL, never applied alone. `quand`: under
 * a fraction of the hit points or of the headcount; at a moment; at a given round. `une_fois` defaults to true.
 * `tactique` replaces the tactic shown; `active` and `retire` name actions by key.
 */
export const schemaDeclencheur = z.strictObject({
  cle: z.string(),
  nom: z.string(),
  quand: z.union([
    z.strictObject({ t: z.enum(['pv_sous', 'effectif_sous']), fraction: z.number().gt(0).max(1) }),
    z.strictObject({ t: z.enum(['debut_combat', 'debut_de_tour', 'touche', 'allie_a_terre', 'premiere_perte']) }),
    z.strictObject({ t: z.literal('round'), n: z.int().min(1) }),
  ]),
  une_fois: z.boolean().optional().meta({ default: true }),
  tactique: z.string().max(500).optional().meta({ description: 'what it does from now on; replaces the tactic shown' }),
  active: z.array(z.string()).optional().meta({ description: 'keys of actions that become available' }),
  retire: z.array(z.string()).optional(),
  change: schemaChangeProfil.optional(),
  effets: z.array(schemaEffetProfil).max(4).optional(),
});
/** A trigger of a profile (§ 6.2). */
export type Declencheur = z.infer<typeof schemaDeclencheur>;
/** The default of `une_fois` (§ 6.2). */
export const DEFAUT_UNE_FOIS = true;

const sansDoublon = (cles: string[]) => new Set(cles).size === cles.length;

/**
 * The profile, shape 1 (§ 6.2). Strict: an unknown field is refused.
 *
 * - `base`: the key of a profile it inherits from; every field absent here comes from it. `sans`: keys of inherited
 *   actions, resources, traits or triggers not to keep.
 * - `fiche`: « this profile IS this character », the key of the lore sheet of a named NPC; one profile at most per sheet
 *   (guarded by the service, not by the base).
 * - `appartient`: « this profile belongs to » a faction, a people, a place: keys of lore sheets, as many as wanted, no
 *   duplicate. A sheet lists its standard profiles this way.
 * - `portrait`: the key of a file of the media library.
 * - `pv_fixe`: absent, the hit points are round(4.5 × `dv`), the same for each member.
 * - `moral`: `null` never tests. `sauvegarde` is the single save; `sauvegardes` overrides it per kind.
 * - Without `base`, the catalogue check requires `dv`, `ca`, `attaque`, `sauvegarde`.
 */
export const schemaProfil = z.strictObject({
  v: z.literal(1),
  espece: z.enum(['humain', 'creature', 'robot', 'autre']),
  base: z.string().optional().meta({ description: 'key of a profile it inherits from; every field absent here comes from it' }),
  sans: z.array(z.string()).max(32).optional()
    .meta({ description: 'keys of inherited actions, resources, traits or triggers not to keep' }),
  fiche: z.string().optional().meta({ description: 'key of the lore sheet of a named NPC; one profile at most per sheet' }),
  appartient: z.array(z.string()).refine(sansDoublon, { message: 'duplicate key' }).optional().meta({
    uniqueItems: true,
    description: 'keys of lore sheets this profile belongs to (faction, people, place); as many as wanted; a sheet lists its standard profiles this way',
  }),
  portrait: z.string().optional().meta({ description: 'key of a file of the media library' }),
  dv: z.int().min(1).max(30).optional(),
  pv_fixe: z.int().min(1).max(999).optional().meta({ description: 'absent: round(4.5 × DV), the same for each member' }),
  ca: z.int().min(0).max(30).optional(),
  attaque: z.int().min(-5).max(30).optional().meta({ description: 'bonus to hit of the profile' }),
  bonus_degats: z.int().min(0).max(20).optional().meta({ description: 'added to the dice of the weapon, whatever the weapon in hand' }),
  deplacement_m: z.int().min(0).max(60).optional(),
  moral: z.int().min(2).max(12).nullable().optional().meta({ description: 'null: never tests' }),
  competence: z.int().min(0).max(6).optional(),
  sauvegarde: z.int().min(2).max(20).optional(),
  sauvegardes: z.strictObject({
    physique: z.int().optional(), evasion: z.int().optional(), mentale: z.int().optional(),
  }).optional(),
  escouade: z.strictObject({ defaut: z.int().min(1).max(9), max: z.int().min(1).max(30).optional() }).optional(),
  ressources: z.array(schemaRessource).max(8).optional(),
  actions: z.array(schemaActionProfil).max(24).optional(),
  declencheurs: z.array(schemaDeclencheur).max(8).optional(),
  traits: z.array(z.strictObject({ cle: z.string(), nom: z.string(), texte: z.string().max(500) })).max(8).optional(),
  tactique: z.string().max(1000).optional(),
  butin: z.array(z.strictObject({
    nom: z.string(), objet: z.string().optional().meta({ description: 'key of the equipment catalogue' }), qte: z.int().min(1).optional(), credits: z.int().min(0).optional(),
  })).max(20).optional(),
  note: z.string().max(1000).optional(),
});
/** The combat profile of an NPC or a monster, as the catalogue stores it (§ 6.2). */
export type Profil = z.infer<typeof schemaProfil>;

/**
 * The JSON schema published for a profile (§ 6.2): the one of the zod above, under its id. It carries what the model
 * writes for whoever authors a profile from it: `uniqueItems` on `appartient` (the zod holds it by a refinement the
 * conversion would lose), the `default` of each field that has one, and the `description` of the fields.
 */
export const schemaJsonProfil: Record<string, unknown> = { $id: ID_SCHEMA_PROFIL, ...z.toJSONSchema(schemaProfil) };

/**
 * What a line of an encounter may adjust of a profile for ONE scenario (§ 6.5 `ajustements`, a closed list), applied to
 * the profile resolved for that session. The profile of the catalogue does not move.
 */
export const schemaAjustementsProfil = schemaProfil.pick({
  pv_fixe: true, dv: true, ca: true, attaque: true, bonus_degats: true, moral: true, deplacement_m: true, tactique: true, note: true,
});
/** The adjustments an encounter makes to a profile (§ 6.5). */
export type AjustementsProfil = z.infer<typeof schemaAjustementsProfil>;

/** The inheritance chain of a profile is four levels deep at most (§ 6.2, catalogue check). */
export const PROFONDEUR_BASE = 4;
/** The fields the catalogue check requires of a profile with no `base` (§ 6.2). */
export const REQUIS_SANS_BASE = ['dv', 'ca', 'attaque', 'sauvegarde'] as const;
