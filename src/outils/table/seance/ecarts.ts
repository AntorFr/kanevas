import { z } from 'zod';

/**
 * The shapes of a delta (session model § 3.3): what an entry of the journal ASKS of a state document. Folding applies it;
 * the state of a space is the fold of the deltas that count. The shapes come first, then what ONE delta does to ONE document
 * (`appliquerEcart`). Which deltas count is `compter.ts`; folding a journal is `plier.ts`.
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

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The segments of a path (a JSON pointer, § 3.3); none for the whole document. */
export const segmentsDe = (chemin: string): string[] =>
  chemin === '' ? [] : chemin.slice(1).split('/').map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'));

/**
 * The value at a path, `undefined` when there is none. A path goes through objects only: a state never holds an indexed
 * array (§ 3.3), so a segment is never the rank of a member.
 */
export function lireChemin(doc: unknown, chemin: string): unknown {
  let v = doc;
  for (const s of segmentsDe(chemin)) {
    if (!estObjet(v) || !Object.hasOwn(v, s)) return undefined;
    v = v[s];
  }
  return v;
}

/** What applying one delta gives: the new document, or why this delta means nothing on this document. */
export type Pli = { doc: unknown } | { impossible: string };

type Feuille = { valeur: unknown } | { retirer: true } | { impossible: string };

/**
 * The objects a fold has itself made since it began: they are its own, nobody else holds them, so it changes them in place
 * instead of copying them again. Without it, folding thousands of deltas over a large collection copies it thousands of times.
 */
export type Propres = WeakSet<object>;

/** An object this fold may change: `o` when it made it, else a copy, which becomes its own. */
function aSoi(o: Record<string, unknown>, propres: Propres | undefined): Record<string, unknown> {
  if (propres?.has(o)) return o;
  const copie = { ...o };
  propres?.add(copie);
  return copie;
}

/** Puts a field, `__proto__` included: a key of a state is only ever a key. */
const mettre = (o: Record<string, unknown>, cle: string, value: unknown): Record<string, unknown> =>
  Object.defineProperty(o, cle, { value, enumerable: true, writable: true, configurable: true });

/** `doc` where `f` has changed the value at `segments`, as a copy but for what is in `propres`. Nothing moves when it is impossible. */
function changer(doc: unknown, segments: readonly string[], f: (avant: unknown) => Feuille, propres: Propres | undefined): Pli {
  const [tete, ...reste] = segments;
  if (tete === undefined) {
    const r = f(doc);
    if ('impossible' in r) return r;
    return { doc: 'retirer' in r ? null : r.valeur };
  }
  if (!estObjet(doc)) return { impossible: `nothing holds « ${tete} »` };
  const present = Object.hasOwn(doc, tete);
  if (reste.length > 0) {
    if (!present) return { impossible: `« ${tete} » does not exist` };
    const r = changer(doc[tete], reste, f, propres);
    return 'impossible' in r ? r : { doc: mettre(aSoi(doc, propres), tete, r.doc) };
  }
  const r = f(present ? doc[tete] : undefined);
  if ('impossible' in r) return r;
  const out = aSoi(doc, propres);
  if ('valeur' in r) return { doc: mettre(out, tete, r.valeur) };
  delete out[tete];
  return { doc: out };
}

/** What makes two members of a set the same (§ 3.3): their value for scalars, their `cle` for objects; `null` for none. */
function identite(membre: unknown): string | null {
  if (estObjet(membre)) return typeof membre.cle === 'string' ? `cle:${membre.cle}` : null;
  return Array.isArray(membre) || membre === undefined ? null : `valeur:${JSON.stringify(membre)}`;
}

/** A bound read at the moment of folding (§ 3.3): a number, `null` for none, `undefined` when its path leads to neither. */
function lireBorne(doc: unknown, borne: Borne | undefined): number | null | undefined {
  if (borne === undefined || borne === null || typeof borne === 'number') return borne ?? null;
  const v = lireChemin(doc, borne.chemin);
  return v === null || typeof v === 'number' ? v : undefined;
}

/**
 * Applies one delta to one document (§ 3.3) and returns the new document; the one received is left as it is. `null` is the
 * ABSENT document: only a `valeur` with an empty path gives it a content.
 *
 * A delta may mean nothing on this document (« impossible »): the object that holds the field is not there, the field to add
 * to is not a number, the set is not a list. It then changes NOTHING; it never builds half an object. Who folds decides
 * what that is worth: a fault for a fresh entry, a delta without effect when an earlier entry was undone since.
 *
 * `propres` is for who folds SEVERAL deltas in a row and drops the documents in between (`plier`): what it made itself is
 * then changed in place. What a delta carries is never its own: an entry is never changed.
 */
export function appliquerEcart(doc: unknown, ecart: Ecart, propres?: Propres): Pli {
  if (doc === null && ecart.chemin !== '') return { impossible: 'the document does not exist' };
  const segments = segmentsDe(ecart.chemin);
  if (ecart.g === 'valeur') {
    return changer(doc, segments, () => (ecart.apres === undefined ? { retirer: true } : { valeur: ecart.apres }), propres);
  }
  if (ecart.g === 'nombre') {
    const bas = lireBorne(doc, ecart.bornes?.[0]);
    const haut = lireBorne(doc, ecart.bornes?.[1]);
    if (bas === undefined || haut === undefined) return { impossible: 'a bound leads to no number' };
    return changer(doc, segments, (avant) => {
      if (typeof avant !== 'number') return { impossible: `« ${ecart.chemin} » is not a number` };
      let v = avant + ecart.delta;
      if (bas !== null) v = Math.max(bas, v);
      if (haut !== null) v = Math.min(haut, v);
      return Number.isSafeInteger(v) ? { valeur: v } : { impossible: `« ${ecart.chemin} » leaves the integers` };
    }, propres);
  }
  const plus = ecart.plus ?? [];
  const moins = (ecart.moins ?? []).map(identite);
  if (moins.includes(null) || plus.some((m) => identite(m) === null)) return { impossible: 'a member of the set has no identity' };
  return changer(doc, segments, (avant) => {
    if (!Array.isArray(avant)) return { impossible: `« ${ecart.chemin} » is not a set` };
    const membres = avant.filter((m) => !moins.includes(identite(m)));
    for (const m of plus) {
      const place = membres.findIndex((x) => identite(x) === identite(m));
      if (place < 0) membres.push(m); else membres[place] = m;
    }
    return { valeur: membres };
  }, propres);
}

/** Whether two deltas write the same field, or one a field the other holds: same space, and one path begins the other. */
export function seChevauchent(a: Ecart, b: Ecart): boolean {
  if (a.espace !== b.espace) return false;
  const [x, y] = [segmentsDe(a.chemin), segmentsDe(b.chemin)];
  return x.slice(0, y.length).every((s, i) => s === y[i]);
}

/** Whether a path is one an owner opened (§ 5.1): segment by segment, `*` standing for exactly one. */
export function cheminCorrespond(motif: string, chemin: string): boolean {
  const m = segmentsDe(motif);
  const c = segmentsDe(chemin);
  return m.length === c.length && m.every((s, i) => s === '*' || s === c[i]);
}
