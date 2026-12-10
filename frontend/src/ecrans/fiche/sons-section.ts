import type { TypeSon } from '../../sons/regles';
import type { EntreeSonSection } from './types';

/** E-36 bounds (docs/donnees.md, `sections_sons`). */
export const MAX_SONS = 50;
export const GAIN_MIN = -24;
export const GAIN_MAX = 12;
export const MAX_CONSIGNE = 500;
export const MAX_LIBELLE = 120;
export const MAX_MANQUANT_NOM = 120;
export const MAX_MANQUANT_DESCRIPTION = 1000;
export const MAX_MANQUANT_OU = 500;

/** What `PUT …/sections/:sid/sons` takes for one entry. */
export interface EntreeSaisie {
  son?: string;
  manquant?: { nom: string; description: string; ou: string };
  libelle: string;
  lecture: TypeSon | null;
  gainDb: number;
  boucle: boolean;
  consigne: string;
}

/** A removed sound: it still exists (`cle`) but this GM no longer reads it. */
export const estRetire = (e: EntreeSonSection): boolean => e.manquant?.cle !== undefined;

/** The entry as the list sends it back: the removed sound keeps its place by its key, a missing one by its words. */
export function saisieDe(e: EntreeSonSection): EntreeSaisie {
  const commun = { libelle: e.libelle, lecture: e.lecture, gainDb: e.gainDb, boucle: e.boucle, consigne: e.consigne };
  if (e.son) return { son: e.son.cle, ...commun };
  const m = e.manquant!;
  if (m.cle !== undefined) return { son: m.cle, ...commun };
  return { manquant: { nom: m.nom, description: m.description, ou: m.ou }, ...commun };
}

export const nomDeEntree = (e: EntreeSonSection): string => (e.libelle !== '' ? e.libelle : (e.son?.nom ?? e.manquant?.nom ?? ''));

export const gainLisible = (db: number): string => (db > 0 ? `+${db} dB` : db < 0 ? `−${-db} dB` : '0 dB');

const MODES: Record<TypeSon, string> = { fond: 'fond', musique: 'musique', bruitage: 'bruitage' };

/** « mode · boucle · gain · consigne »: only what is set (the instruction is shown under the row). */
export function reglagesDe(e: EntreeSonSection): string[] {
  const l: string[] = [];
  if (e.lecture !== null) l.push(MODES[e.lecture]);
  if (e.boucle) l.push('boucle');
  if (e.gainDb !== 0) l.push(gainLisible(e.gainDb));
  return l;
}

/** The gain typed in the form: an integer from −24 to +12 (the minus sign may be U+2212). */
export function lireGain(v: string): number | null {
  const t = v.trim().replace('−', '-');
  if (t === '') return 0;
  if (!/^[+-]?\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= GAIN_MIN && n <= GAIN_MAX ? n : null;
}

/** The type and loop the player applies to an entry: its mode when set, else the sound's type. */
export function regleDeLecture(e: EntreeSonSection): { type: TypeSon; boucle: boolean } | null {
  if (!e.son) return null;
  return { type: e.lecture ?? e.son.type, boucle: e.boucle };
}
