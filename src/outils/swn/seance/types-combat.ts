import { z } from 'zod';

/**
 * The combat sheet of a ship (session model § 6.6): the `donnees` of an element of the catalogue nature `vaisseaux_combat`
 * of the tool `swn/seance`, shape 1; the shape it takes once RESOLVED, which the session freezes; and what an encounter or
 * a race says of a ship (`source`, adjustments, `bonus_course`).
 *
 * Two sheets, two roles. The detailed sheet is the design of the Ships tool, and it is optional. The combat sheet is what
 * is played: reusable from one game to the next, as a profile of NPC, and the same for space combat and for the race.
 * Types and schemas only: the resolution and the catalogue checks belong to the files that use them.
 */

/** The name of the catalogue nature that holds the combat sheets (§ 6.6). */
export const NATURE_VAISSEAUX_COMBAT = 'vaisseaux_combat';

const sansDoublon = (cles: string[]) => new Set(cles).size === cles.length;

/** A weapon typed in by hand (§ 6.6 `coque.armes`): its key, its name, its damage as written, what it pierces, its traits. */
export const schemaArmeSaisie = z.strictObject({
  cle: z.string(),
  nom: z.string(),
  degats: z.string(),
  perforant: z.int().min(0).optional(),
  traits: z.array(z.string()).optional(),
});
/** A weapon of a hull typed in by hand (§ 6.6). */
export type ArmeSaisie = z.infer<typeof schemaArmeSaisie>;

/**
 * The hull of a combat sheet (§ 6.6 `coque`), by its `source`.
 *
 * - `conception`: the key of a design. Hit points, AC, armour, speed, weapons and systems are COMPUTED from it, never typed:
 *   the combat sheet cannot say them again, hence cannot contradict them. A changed design changes the sheet at the next read.
 * - `saisie`: a ship with no detailed sheet, figures typed by hand.
 *
 * Going from one to the other does not change the key of the sheet.
 */
export const schemaCoque = z.discriminatedUnion('source', [
  z.strictObject({ source: z.literal('conception'), conception: z.string() }),
  z.strictObject({
    source: z.literal('saisie'),
    classe: z.string(),
    pv: z.int().min(1),
    ca: z.int(),
    armure: z.int().min(0),
    vitesse: z.int(),
    armes: z.array(schemaArmeSaisie),
    systemes: z.array(z.string()).optional(),
  }),
]);
/** The hull of a combat sheet: computed from a design, or typed in (§ 6.6). */
export type Coque = z.infer<typeof schemaCoque>;

/** A variant of a ship (§ 6.6 `variantes`): a name, and the AC and speed it gives when they differ. */
export const schemaVariante = z.strictObject({ nom: z.string(), ca: z.int().optional(), vitesse: z.int().optional() });
/** A variant of a ship (§ 6.6). */
export type Variante = z.infer<typeof schemaVariante>;

/**
 * The crew of a combat sheet (§ 6.6 `equipage`), by its `genre`.
 *
 * - `joueurs`: the sheet carries NO crew figure. Who is at which post is said in the session; command points, skills and
 *   bonuses are computed from the real sheets of the player characters present, never copied.
 * - `pnj`: the crew is set AS A WHOLE, never NPC by NPC nor post by post: command points, skill, initiative, and the bonus
 *   to hit by weapon key (default: skill + 2). `niveau` is a free label of its quality; the figures are the others. It is a
 *   default: an encounter may adjust it, and the GM changes it at the table.
 */
export const schemaEquipage = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('joueurs') }),
  z.strictObject({
    genre: z.literal('pnj'),
    pc: z.int().min(0),
    competence: z.int(),
    initiative: z.int().optional(),
    bonus: z.record(z.string(), z.int()).optional(),
    niveau: z.string().optional(),
  }),
]);
/** The crew of a combat sheet: the players', or NPCs set as a whole (§ 6.6). */
export type Equipage = z.infer<typeof schemaEquipage>;
/** The default bonus to hit of an NPC crew for a weapon with no entry in `bonus` (§ 6.6): skill + 2. */
export const bonusParDefaut = (competence: number): number => competence + 2;

/**
 * The combat sheet of a ship, shape 1 (§ 6.6). Strict: an unknown field is refused. The schema has no `cle`: the key and
 * the name are in the envelope of the catalogue element.
 *
 * - `fiche`: the key of the lore sheet of THIS ship; one combat sheet at most per lore sheet (guarded by the service, not
 *   by the base).
 * - `appartient`: lore sheets it belongs to (faction, fleet, place), no duplicate.
 * - `portrait`: the key of a file of the media library.
 */
export const schemaFicheCombat = z.strictObject({
  v: z.literal(1),
  fiche: z.string().optional(),
  appartient: z.array(z.string()).refine(sansDoublon, { message: 'duplicate key' }).optional(),
  portrait: z.string().optional(),
  coque: schemaCoque,
  variantes: z.array(schemaVariante).optional(),
  equipage: schemaEquipage,
});
/** The combat sheet of a ship, as the catalogue stores it (§ 6.6). */
export type FicheCombat = z.infer<typeof schemaFicheCombat>;

/**
 * A weapon once resolved (§ 6.6, § 5.4 « Systèmes par identifiant »). `id` names it within the ship: two identical weapons
 * are two systems (`<key>-2` is the second of that key); nothing is ever named by its displayed name.
 */
export const schemaArmeResolue = z.strictObject({
  id: z.string().min(1),
  cle: z.string(),
  nom: z.string(),
  degats: z.string(),
  perforant: z.int().min(0),
  traits: z.array(z.string()),
});
/** A weapon of a resolved combat sheet (§ 6.6). */
export type ArmeResolue = z.infer<typeof schemaArmeResolue>;

/**
 * The combat sheet once RESOLVED (§ 6.6 « En séance », § 4.2): the figures in full, whatever the hull's source, so that the
 * package taken away suffices offline. The entity `swn/vaisseau` freezes it at its start.
 *
 * - `origine`: where the figures came from; `conception` is then the key of the design, else `null`.
 * - `pv` is the maximum of the hull. `vitesse` is `null` for a ship that does not move (a station).
 * - `rang_moteur`: the drive rating computed from the design (§ 7.5); `null` when the hull is typed in, which has none.
 * - `systemes`: the other systems, each with an id of its own.
 */
export const schemaCombatResolu = z.strictObject({
  v: z.literal(1),
  origine: z.enum(['conception', 'saisie']),
  conception: z.string().nullable(),
  classe: z.string(),
  pv: z.int().min(1),
  ca: z.int(),
  armure: z.int().min(0),
  vitesse: z.int().nullable(),
  rang_moteur: z.int().min(0).nullable(),
  armes: z.array(schemaArmeResolue),
  systemes: z.array(z.strictObject({ id: z.string().min(1), nom: z.string() })),
  variantes: z.array(schemaVariante),
  equipage: schemaEquipage,
  fiche: z.string().optional(),
  portrait: z.string().optional(),
});
/** A combat sheet with every figure computed, frozen by the session (§ 6.6). */
export type CombatResolu = z.infer<typeof schemaCombatResolu>;

/**
 * Where a line of `swn/engagement` or a competitor of `swn/course` takes its ship (§ 6.6 « Rencontres et courses »):
 *
 * - `{ combat }`: the key of a combat sheet of the catalogue (replaces `{ fiche }` and `{ exemple }` of § 7.5);
 * - `{ participant }`: a ship already in the session, with its hull of the moment;
 * - `{ libre }`: an improvised one, its whole sheet written in place, hull typed in.
 */
export const schemaSourceCombat = z.union([
  z.strictObject({ combat: z.string().min(1) }),
  z.strictObject({ participant: z.string().min(1).max(64) }),
  z.strictObject({ libre: schemaFicheCombat.refine((f) => f.coque.source === 'saisie', { message: 'an improvised ship has a typed-in hull', path: ['coque', 'source'] }) }),
]);
/** The source of a ship in an encounter or a race (§ 6.6). */
export type SourceCombat = z.infer<typeof schemaSourceCombat>;

/**
 * What a line of an encounter or a competitor may ADJUST of its combat sheet, for that encounter only (§ 6.6): command
 * points, skill, bonus by weapon key, initiative, variants, and who of the session sits at which posts (`equipiers`). Every
 * field is optional; the sheet of the catalogue does not move.
 */
export const schemaAjustementsCombat = z.strictObject({
  pc: z.int().min(0).optional(),
  competence: z.int().optional(),
  bonus: z.record(z.string(), z.int()).optional(),
  initiative: z.int().optional(),
  variantes: z.array(schemaVariante).optional(),
  equipiers: z.array(z.strictObject({
    participant: z.string().min(1).max(64),
    postes: z.array(z.string().min(1)).min(1),
    capitaine_stellaire: z.boolean().optional(),
  })).optional(),
});
/** The adjustments an encounter makes to a combat sheet (§ 6.6). */
export type AjustementsCombat = z.infer<typeof schemaAjustementsCombat>;

/**
 * `bonus_course` of a competitor of an element `swn/course` (§ 5.5): an optional integer added to its race roll (2d6 +
 * pilot's skill + speed + `bonus_course`), at every stage. An adjustment of THIS race: never on the combat sheet nor on
 * the design; it touches neither the shots, nor the initiative, nor the actions. The total is never stored.
 */
export const schemaBonusCourse = z.int();
/** The value of `bonus_course` when a competitor does not carry it (§ 5.5). */
export const DEFAUT_BONUS_COURSE = 0;
