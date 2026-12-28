import { z } from 'zod';

import { estRefParticipant } from './contrat.js';
import type { PartPublique, PartRecue } from './entree.js';
import type { EtatFil } from './types-fil.js';

/**
 * What stands between a player and the session (session model § 10.3, § 10.4): the references a player sends are translated,
 * the internal names they should not know are recognised, and what they read of the journal is picked for them.
 */

/** Changes, or reads, every reference to a participant in data already accepted by their schema (`refParticipant`, § 5.1). */
export function parcourirRefs(schema: unknown, valeur: unknown, f: (ref: string) => string): unknown {
  if (valeur === undefined || valeur === null) return valeur;
  if (estRefParticipant(schema)) return typeof valeur === 'string' ? f(valeur) : valeur;
  if (!(schema instanceof z.ZodType)) return valeur;
  const def = schema._zod.def as unknown as Record<string, unknown> & { type: string };
  const objet = valeur as Record<string, unknown>;
  switch (def.type) {
    case 'optional': case 'nullable': case 'default': case 'prefault': case 'nonoptional': case 'readonly': case 'catch':
      return parcourirRefs(def.innerType, valeur, f);
    case 'object': {
      const shape = def.shape as Record<string, unknown>;
      return Object.fromEntries(Object.entries(objet).map(([k, v]) => [k, Object.hasOwn(shape, k) ? parcourirRefs(shape[k], v, f) : v]));
    }
    case 'array':
      return (valeur as unknown[]).map((v) => parcourirRefs(def.element, v, f));
    case 'tuple':
      return (valeur as unknown[]).map((v, i) => parcourirRefs((def.items as unknown[])[i] ?? def.rest, v, f));
    case 'record':
      return Object.fromEntries(Object.entries(objet).map(([k, v]) => [parcourirRefs(def.keyType, k, f) as string, parcourirRefs(def.valueType, v, f)]));
    case 'union': {
      const option = (def.options as z.ZodType[]).find((o) => o.safeParse(valeur).success);
      return option ? parcourirRefs(option, valeur, f) : valeur;
    }
    case 'intersection':
      return parcourirRefs(def.right, parcourirRefs(def.left, valeur, f), f);
    case 'lazy':
      return parcourirRefs((def.getter as () => unknown)(), valeur, f);
    case 'pipe':
      return parcourirRefs(def.in, valeur, f);
    default:
      return valeur;
  }
}

/**
 * The key behind the name a player gives a participant (§ 10.3): its `pid`, or its alias in an episode that is running.
 * `null` for anything else, an internal key included.
 */
export function cleDeRef(fil: EtatFil, ref: string): string | null {
  for (const [cle, p] of Object.entries(fil.participants)) if (p.pid === ref) return cle;
  for (const e of Object.values(fil.episodes)) {
    if (e.statut === 'fini') continue;
    for (const [cle, alias] of Object.entries(e.alias)) if (alias === ref) return cle;
  }
  return null;
}

/** Whether a value holds, as a whole text or as a key, a name for which `interne` says yes. */
export function contient(valeur: unknown, interne: (texte: string) => boolean): boolean {
  if (typeof valeur === 'string') return interne(valeur);
  if (Array.isArray(valeur)) return valeur.some((v) => contient(v, interne));
  if (typeof valeur !== 'object' || valeur === null) return false;
  return Object.entries(valeur).some(([k, v]) => interne(k) || contient(v, interne));
}

/** A participant a reader holds: its key, to find their part, and its `pid`, the only name of it that leaves. */
export interface Tenu { cle: string; pid: string }

/**
 * What ONE reader receives of the public part of an entry (§ 3.2, § 10.4): their own part if they have one, otherwise the
 * one of the table; never both, never the part of someone else, never a key. Empty when there is nothing for them: the
 * entry is then left out, and nothing says that it exists.
 *
 * - One line per participant when they hold several that each have a part; `pour` (its `pid`) then says which.
 * - An undo is read by those who read what it undoes, and by nobody else: `parRef` gives the stored part of a `ref`.
 *   When the part it names is itself an undo, that one no longer holds: the first part counts again.
 */
export function partsRecues(
  publique: PartPublique | null | undefined, tenus: readonly Tenu[], parRef: (ref: string) => PartPublique | null | undefined,
): PartRecue[] {
  if (!publique) return [];
  if ('annule' in publique) {
    const vues = new Set([publique.ref]);
    let cible = parRef(publique.annule);
    while (cible && 'annule' in cible && !vues.has(cible.ref)) { vues.add(cible.ref); cible = parRef(cible.annule); }
    const lue = cible && !('annule' in cible) && partsRecues(cible, tenus, parRef).length > 0;
    return lue ? [{ v: 1, ref: publique.ref, annule: publique.annule }] : [];
  }
  const { v, ref, table, soi = {} } = publique;
  const siennes = tenus.filter((t) => Object.hasOwn(soi, t.cle));
  if (siennes.length === 0) return table ? [{ v, ref, part: table }] : [];
  return siennes.map((t) => ({ v, ref, part: soi[t.cle]!, ...(siennes.length > 1 ? { pour: t.pid } : {}) }));
}
