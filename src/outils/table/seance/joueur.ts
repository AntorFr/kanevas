import { z } from 'zod';

import { compter, estLue, pourquoi, type Ligne } from './compter.js';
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

/** The earlier parts a public part takes back, in one form whichever it was written in (§ 3.2). */
export const refsReprises = (p: { annule?: string | readonly string[] | undefined }): readonly string[] =>
  (p.annule === undefined ? [] : typeof p.annule === 'string' ? [p.annule] : p.annule);

/**
 * The parts that no longer hold, among parts in the order of the journal (§ 3.2): those a LATER part that holds takes back.
 * One reading for everyone: the page of a player on the lines it received, the core on the whole journal. A name that is not
 * the one of an earlier part has no effect.
 */
export function refsMortes(parts: readonly { ref: string; annule?: string | readonly string[] | undefined }[]): Set<string> {
  const mortes = new Set<string>();
  const vues = new Set<string>();
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]!;
    vues.add(p.ref);
    if (!mortes.has(p.ref)) for (const r of refsReprises(p)) if (!vues.has(r)) mortes.add(r);
  }
  return mortes;
}

/**
 * What the last entry of a journal must take back so that a reader shows exactly what counts (§ 3.2, § 3.4): after it, a part
 * with a text holds if and only if its entry counts for the GM (`pourquoi` says nothing). Undo, redo, change and reset all
 * go through here.
 *
 * From the last part to the first: one that holds and whose entry no longer counts is taken back; so is one without any text
 * that keeps back a part whose entry counts again. The parts it had taken back are met further on, and judged in their turn.
 * In the order of the journal.
 */
export function refsAReprendre(journal: readonly Ligne[]): string[] {
  const c = compter(journal);
  const lignes = journal.filter(estLue).filter((l) => l.pliee && l.public !== null);
  const comptent = new Set(lignes.filter((l) => 'table' in l.public! && pourquoi(c, l) === null).map((l) => l.public!.ref));
  const mortes = new Set<string>();
  const out: string[] = [];
  for (const { public: p } of lignes.reverse()) {
    const { ref } = p!;
    if (mortes.has(ref)) continue;
    const reprises = refsReprises(p!);
    if ('table' in p! ? !comptent.has(ref) : reprises.some((r) => comptent.has(r))) out.push(ref);
    else for (const r of reprises) mortes.add(r);
  }
  return out.reverse();
}

/**
 * What ONE reader receives of the public part of an entry (§ 3.2, § 10.4): their own part if they have one, otherwise the
 * one of the table; never both, never the part of someone else, never a key. Empty when there is nothing for them: the
 * entry is then left out, and nothing says that it exists.
 *
 * - One line per participant when they hold several that each have a part; `pour` (its `pid`) then says which.
 * - What it takes back (`annule`) is told to those who had received it, and to nobody else: `parRef` gives the stored part of
 *   a `ref`. When there is no text for them, only that is left. On several lines, each of them says it.
 */
export function partsRecues(
  publique: PartPublique | null | undefined, tenus: readonly Tenu[], parRef: (ref: string) => PartPublique | null | undefined,
): PartRecue[] {
  const siennesDe = (p: PartPublique): Tenu[] => ('table' in p ? tenus.filter((t) => p.soi !== undefined && Object.hasOwn(p.soi, t.cle)) : []);
  // Whether this reader received something of a part. A knot of names, which only a forged upload can hold, reads as nothing.
  const recues = new Map<string, boolean>();
  const recue = (ref: string): boolean => {
    const deja = recues.get(ref);
    if (deja !== undefined) return deja;
    recues.set(ref, false);
    const p = parRef(ref);
    const oui = !!p && (('table' in p && (p.table !== null || siennesDe(p).length > 0)) || refsReprises(p).some(recue));
    recues.set(ref, oui);
    return oui;
  };
  if (!publique) return [];
  const { v, ref } = publique;
  recues.set(ref, false);
  const reprises = refsReprises(publique).filter(recue);
  const annule = reprises.length > 0 ? { annule: reprises } : {};
  const siennes = siennesDe(publique);
  if ('table' in publique && siennes.length > 0) {
    return siennes.map((t) => ({ v, ref, part: publique.soi![t.cle]!, ...(siennes.length > 1 ? { pour: t.pid } : {}), ...annule }));
  }
  if ('table' in publique && publique.table) return [{ v, ref, part: publique.table, ...annule }];
  return reprises.length > 0 ? [{ v, ref, annule: reprises }] : [];
}
