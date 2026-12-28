import { z } from 'zod';

import { schemaCleParticipant } from '../../table/seance/entree.js';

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

/**
 * The class of a ship, as a CLOSED list of codes (§ 6.6 `classe`, § 7.5): French words, lower case, no accent. The rules
 * read it (what a hit costs to repair, what happens at zero hull points), so a free text is refused. The order is the
 * rank of the hull in a design: `coque.classe` of the Ships tool is 1 to 4 (`src/outils/swn/regles/vaisseau.ts`).
 */
export const CLASSES_VAISSEAU = ['chasseur', 'fregate', 'croiseur', 'capital'] as const;
/** The class of a ship (§ 6.6). */
export type ClasseVaisseau = (typeof CLASSES_VAISSEAU)[number];
/** The class code of the rank a design carries (`coque.classe`, 1 to 4); `null` for any other number. */
export const classeDeRang = (rang: number): ClasseVaisseau | null => CLASSES_VAISSEAU[rang - 1] ?? null;
/** The rank (1 to 4) a design would carry for this class code. */
export const rangDeClasse = (classe: ClasseVaisseau): number => CLASSES_VAISSEAU.indexOf(classe) + 1;

/**
 * A weapon typed in by hand (§ 6.6 `coque.armes`): its key, its name, its damage as written, what it pierces, its traits. A
 * weapon to DODGE (§ 5.4) is never a ship's: only an installation of an engagement carries one (`elements-espace.ts`).
 */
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
 * What a combat sheet ADJUSTS of the design it takes its hull from: the report writes it when the GM carries over what he
 * changed at the table, and the design never moves. Each figure given replaces the one of the design, whatever that becomes.
 *
 * - `armes`: by the id the weapon has on the resolved design (`laser`, `laser-2`): what it is instead, or `null`: taken off.
 *   One the design no longer has is ignored, and signalled.
 * - `armes_en_plus`: the weapons the design does not have.
 */
export const schemaAjustementsCoque = z.strictObject({
  ca: z.int().optional(),
  vitesse: z.int().optional(),
  armure: z.int().min(0).optional(),
  pv: z.int().min(1).optional(),
  armes: z.record(z.string().min(1).max(200), schemaArmeSaisie.omit({ cle: true }).nullable()).optional(),
  armes_en_plus: z.array(schemaArmeSaisie).optional(),
});
/** What a combat sheet adjusts of its design. */
export type AjustementsCoque = z.infer<typeof schemaAjustementsCoque>;

/**
 * The hull of a combat sheet (§ 6.6 `coque`), by its `source`.
 *
 * - `conception`: hit points, AC, armour, speed, weapons and systems are COMPUTED from a design, never typed: the combat
 *   sheet cannot say them again. A changed design changes the sheet at the next read. `ajustements`: the few it sets
 *   otherwise, on purpose.
 *   `conception` is THE KEY OF THE LORE SHEET THAT CARRIES THE DESIGN (`fiches.cle`, 200 characters at most). A design has
 *   no key of its own: the table of the designs has an `id` and `fiche_id UNIQUE` (migration 0024), one design at most per
 *   sheet, and `lireConception` takes the id of that sheet (`src/services/swn/conceptions.ts`). Never the id of the design,
 *   never `coque_cle`, which is the key of the hull in the catalogue. A design belongs to ONE universe (its column
 *   `univers_id`): the key is resolved in the universe that reads the sheet. The table is not named here: only
 *   `src/services/swn/` writes its name (`catalogue-vaisseaux.test.ts`).
 * - `saisie`: a ship with no detailed sheet, figures typed by hand; `classe` is one of `CLASSES_VAISSEAU`.
 *
 * Going from one to the other does not change the key of the sheet.
 */
export const schemaCoque = z.discriminatedUnion('source', [
  z.strictObject({ source: z.literal('conception'), conception: z.string().min(1).max(200), ajustements: schemaAjustementsCoque.optional() }),
  z.strictObject({
    source: z.literal('saisie'),
    classe: z.enum(CLASSES_VAISSEAU),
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
 * - `origine`: where the figures came from; `conception` is then the key of the lore sheet that carries the design
 *   (`schemaCoque`), else `null`.
 * - `classe`: one of `CLASSES_VAISSEAU`, whatever the origin; for a design, `classeDeRang(coque.classe)`.
 * - `pv` is the maximum of the hull. `vitesse` is `null` for a ship that does not move (a station).
 * - `rang_moteur`: the drive rating computed from the design (§ 7.5); `null` when the hull is typed in, which has none.
 * - `systemes`: the other systems, each with an id of its own.
 */
export const schemaCombatResolu = z.strictObject({
  v: z.literal(1),
  origine: z.enum(['conception', 'saisie']),
  conception: z.string().min(1).max(200).nullable(),
  classe: z.enum(CLASSES_VAISSEAU),
  pv: z.int().min(1),
  ca: z.int(),
  armure: z.int().min(0),
  vitesse: z.int().nullable(),
  rang_moteur: z.int().min(0).nullable(),
  armes: z.array(schemaArmeResolue),
  systemes: z.array(z.strictObject({ id: z.string().min(1), nom: z.string() })),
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
  z.strictObject({ participant: schemaCleParticipant }),
  z.strictObject({ libre: schemaFicheCombat.refine((f) => f.coque.source === 'saisie', { message: 'an improvised ship has a typed-in hull', path: ['coque', 'source'] }) }),
]);
/** The source of a ship in an encounter or a race (§ 6.6). */
export type SourceCombat = z.infer<typeof schemaSourceCombat>;

/**
 * What a line of an encounter or a competitor may ADJUST of its combat sheet, for that encounter only (§ 6.6): command
 * points, skill, bonus by weapon key, initiative, and who of the session sits at which posts (`equipiers`). Every
 * field is optional; the sheet of the catalogue does not move.
 */
export const schemaAjustementsCombat = z.strictObject({
  pc: z.int().min(0).optional(),
  competence: z.int().optional(),
  bonus: z.record(z.string(), z.int()).optional(),
  initiative: z.int().optional(),
  equipiers: z.array(z.strictObject({
    participant: schemaCleParticipant,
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
