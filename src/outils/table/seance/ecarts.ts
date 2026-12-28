import { z } from 'zod';

/**
 * The shapes of a delta (session model § 3.3): what an entry of the journal ASKS of a state document. Folding applies it;
 * the state of a space is the fold of the deltas that count. Shapes only: the functions that fold live in the files of the core
 * (`plier.ts`, `compter.ts`).
 */

/** The three kinds of delta (§ 3.3): add to a number, put a value, change a set. */
export const GENRES_ECART = ['nombre', 'valeur', 'ensemble'] as const;
/** One of the three kinds of delta (§ 3.3); the field `g` of a delta. */
export type GenreEcart = (typeof GENRES_ECART)[number];

/**
 * The address of a state document (§ 4.1): `fil`, `entite:<participant key>`, `episode:<key>`. Bounded as the column
 * `seance_etats.espace` (1 to 128 characters).
 */
export const schemaEspace = z.string().min(1).max(128);

/**
 * A bound of a `nombre` delta (§ 3.3): an integer, `null` for no bound, or a path OF THE SAME SPACE read at the moment of
 * folding, never frozen in the delta (a maximum that moves is a path).
 */
export const schemaBorne = z.union([z.int().nullable(), z.strictObject({ chemin: z.string() })]);
/** A bound of a `nombre` delta: integer, `null`, or `{ chemin }` read in the same space when folding (§ 3.3). */
export type Borne = z.infer<typeof schemaBorne>;

/**
 * Delta `nombre` (§ 3.3): add `delta`, then bound. `delta` is what is asked, not what went through: the fold stops at the
 * bounds, `[low, high]`. The path is a JSON pointer and never the whole document.
 */
export const schemaEcartNombre = z.strictObject({
  espace: schemaEspace,
  chemin: z.string().regex(/^(\/[^/]+)+$/),
  g: z.literal('nombre'),
  delta: z.int(),
  bornes: z.tuple([schemaBorne, schemaBorne]).optional(),
});
/** A delta that adds an integer to a field, then bounds it (§ 3.3). */
export type EcartNombre = z.infer<typeof schemaEcartNombre>;

/**
 * Delta `valeur` (§ 3.3): put `apres` (absent: remove the key). An empty path is the whole document. `avant` says what the one
 * who decided saw; the fold never reads it. It is laid even when the value is already there: it states, it does not diff.
 */
export const schemaEcartValeur = z.strictObject({
  espace: schemaEspace,
  chemin: z.string().regex(/^(\/[^/]+)*$/),
  g: z.literal('valeur'),
  avant: z.unknown().optional(),
  apres: z.unknown().optional(),
});
/** A delta that puts a value at a path, or removes the key when `apres` is absent (§ 3.3). */
export type EcartValeur = z.infer<typeof schemaEcartValeur>;

/**
 * Delta `ensemble` (§ 3.3): remove `moins`, add `plus`. Members are scalars, or objects recognised by their `cle`.
 */
export const schemaEcartEnsemble = z.strictObject({
  espace: schemaEspace,
  chemin: z.string().regex(/^(\/[^/]+)+$/),
  g: z.literal('ensemble'),
  plus: z.array(z.unknown()).optional(),
  moins: z.array(z.unknown()).optional(),
});
/** A delta that removes members from a set and adds others (§ 3.3). */
export type EcartEnsemble = z.infer<typeof schemaEcartEnsemble>;

/** A delta of any of the three kinds, told apart by `g` (§ 3.1 `$defs.ecart`, § 3.3). An unknown field is refused. */
export const schemaEcart = z.discriminatedUnion('g', [schemaEcartNombre, schemaEcartValeur, schemaEcartEnsemble]);
/** What an entry asks of one state document: one delta, of one of the three kinds (§ 3.3). */
export type Ecart = z.infer<typeof schemaEcart>;

/**
 * Why an entry, or one of its deltas, no longer counts (§ 3.3, « Ce qui compte »): the entry was undone (`annulee`), another
 * living entry replaces it (`remplacee`), or the space was reset over the range that holds it (`remise`).
 */
export const MOTIFS_NE_COMPTE_PLUS = ['annulee', 'remplacee', 'remise'] as const;
/** One of the three reasons an entry or a delta no longer counts (§ 3.3). */
export type MotifNeComptePlus = (typeof MOTIFS_NE_COMPTE_PLUS)[number];

/**
 * One row of the projection `seance_annulations` (§ 3.3, table 9 of the migration): the entry `cible` no longer counts
 * because of the entry `par`.
 */
export interface Annulation { cible: string; par: string; motif: 'annulee' | 'remplacee' }

/**
 * One row of the projection `seance_remises` (§ 3.3, table 10 of the migration): from rank `du_rang` to rank `au_rang`, the
 * deltas written in `espace` no longer count; `par` is the id of the entry that asked it.
 */
export interface Remise { par: string; espace: string; du_rang: number; au_rang: number }
