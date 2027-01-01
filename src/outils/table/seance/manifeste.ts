import { z } from 'zod';

/**
 * The manifest of an animated display, an « artefact » (session model § 7.7): `manifeste.json` at the root of an archive of
 * the media library. Kanevas checks what it passes to the display without knowing what the display draws.
 */

/** The name of the manifest file at the root of the archive (§ 7.7). */
export const FICHIER_MANIFESTE = 'manifeste.json';

/**
 * A JSON schema of a CLOSED object (§ 7.7): `type: "object"` and `additionalProperties: false`, with its properties. What
 * each property allows is JSON Schema, read by the validator of the display's slice; this file only demands the closed
 * object around them.
 */
export const schemaObjetFerme = z.looseObject({
  type: z.literal('object'),
  additionalProperties: z.literal(false),
  properties: z.record(z.string().min(1), z.record(z.string(), z.unknown())),
  required: z.array(z.string().min(1)).optional(),
});
/** A JSON schema whose root is a closed object (§ 7.7). */
export type ObjetFerme = z.infer<typeof schemaObjetFerme>;

/**
 * The manifest, version 1 (§ 7.7). An unknown field is refused.
 *
 * - `entree`: the page the frame opens, a path inside the archive.
 * - `reglages`: the schema of the settings given when the display is shown; absent, it takes none.
 * - `etat`: the schema of its state in session, which lives in the thread (`/artefacts/<key>/etat`); `etat_depart` is where
 *   that state starts.
 * - `reserve_mj`: the fields of the state the players' screen NEVER receives; the copy the GM looks at receives them.
 * - `branchables`: the fields that may follow a datum of the session (§ 7.7 « Brancher »).
 * - `distance`: whether it may be shown to players at a distance; absent means no.
 */
export const schemaManifeste = z.strictObject({
  v: z.literal(1),
  nom: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  entree: z.string().min(1).max(200).regex(/^[^/\\][^\\]*$/),
  reglages: schemaObjetFerme.optional(),
  etat: schemaObjetFerme.optional(),
  etat_depart: z.record(z.string(), z.unknown()).optional(),
  reserve_mj: z.array(z.string().min(1)).max(64).optional(),
  branchables: z.array(z.string().min(1)).max(64).optional(),
  distance: z.boolean().optional(),
});
/** The manifest of an animated display (§ 7.7). */
export type Manifeste = z.infer<typeof schemaManifeste>;

/**
 * Reads a manifest (§ 7.7): the strict schema, then what a schema cannot say. Returns the manifest, or the faults, one
 * line each: the entry page leaves the archive; `etat_depart`, `reserve_mj` or `branchables` names a field the state's
 * schema does not have. Checking `etat_depart` against the schema itself is the validator's work, at the deposit.
 */
export function lireManifeste(brut: unknown): { manifeste: Manifeste } | { fautes: string[] } {
  const lu = schemaManifeste.safeParse(brut);
  if (!lu.success) return { fautes: lu.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`) };
  const m = lu.data;
  const fautes: string[] = [];
  if (m.entree.split('/').some((segment) => segment === '..' || segment === '.' || segment === '')) fautes.push('entree: not a path inside the archive');
  const champs = new Set(Object.keys(m.etat?.properties ?? {}));
  for (const champ of Object.keys(m.etat_depart ?? {})) if (!champs.has(champ)) fautes.push(`etat_depart.${champ}: not a field of the state`);
  for (const champ of m.reserve_mj ?? []) if (!champs.has(champ)) fautes.push(`reserve_mj: « ${champ} » is not a field of the state`);
  for (const champ of m.branchables ?? []) if (!champs.has(champ)) fautes.push(`branchables: « ${champ} » is not a field of the state`);
  return fautes.length > 0 ? { fautes } : { manifeste: m };
}

/** The state the players' screen receives (§ 7.7): the state without the fields the manifest reserves to the GM. */
export function etatPourLaTable(manifeste: Manifeste, etat: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const reserve = new Set(manifeste.reserve_mj ?? []);
  return Object.fromEntries(Object.entries(etat).filter(([champ]) => !reserve.has(champ)));
}

/**
 * One file of the archive (§ 7.7, column `seance_artefacts.contenu`): its path inside the archive and its print. The words
 * are those of the media of a package (`paquet.ts`).
 */
export const schemaFichierArtefact = z.strictObject({
  chemin: z.string().min(1).max(200),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  taille: z.int().min(0),
  type: z.string().min(1).max(120),
});
/** One file of a display's archive, with its print (§ 7.7). */
export type FichierArtefact = z.infer<typeof schemaFichierArtefact>;

/**
 * What the page posts TO the frame of a display, at its opening and at each change (§ 7.7 « Le canal »). `pour` says which
 * copy it is: the players' one never receives the reserved fields.
 */
export const schemaMessageArtefact = z.strictObject({
  type: z.literal('kanevas.artefact'),
  v: z.literal(1),
  pour: z.enum(['table', 'mj']),
  reglages: z.record(z.string(), z.unknown()),
  etat: z.record(z.string(), z.unknown()),
});
/** The message a display receives (§ 7.7). */
export type MessageArtefact = z.infer<typeof schemaMessageArtefact>;

/**
 * What the GM's copy of a display may post back (§ 7.7): a partial change of its state, which the page turns into a command
 * `table/fil:artefact` under the same check. The players' copy is never listened to.
 */
export const schemaDemandeArtefact = z.strictObject({
  type: z.literal('kanevas.artefact.demande'),
  etat: z.record(z.string(), z.unknown()),
});
/** The request a display's GM copy posts (§ 7.7). */
export type DemandeArtefact = z.infer<typeof schemaDemandeArtefact>;
