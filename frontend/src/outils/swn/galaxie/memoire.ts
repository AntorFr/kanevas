/** What a browser remembers of the map's display choices (AD-modes-1). Pure: the text in, the state out. */
import { estMode, type Mode } from './mode';
import type { ChoixZones } from './zones-affichage';

export const CLE_MEMOIRE = 'kanevas.carte';

export interface MemoireCarte {
  mode: Mode;
  noms: boolean;
  orbites: boolean;
  heures: boolean;
  zones: ChoixZones;
}

export const MEMOIRE_DEFAUT: Readonly<MemoireCarte> = { mode: 'consulter', noms: true, orbites: true, heures: true, zones: 'defaut' };

const estZones = (v: unknown): v is ChoixZones => v === 'toutes' || v === 'aucune' || v === 'defaut';

/** Always a valid state: a missing, unreadable, partial or unknown-valued text gives the defaults whole (never a half memory). */
export function lireMemoire(texte: string | null | undefined): MemoireCarte {
  if (typeof texte !== 'string') return { ...MEMOIRE_DEFAUT };
  let v: unknown;
  try { v = JSON.parse(texte); } catch { return { ...MEMOIRE_DEFAUT }; }
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return { ...MEMOIRE_DEFAUT };
  const o = v as Record<string, unknown>;
  if (!estMode(o.mode) || typeof o.noms !== 'boolean' || typeof o.orbites !== 'boolean' || typeof o.heures !== 'boolean' || !estZones(o.zones)) return { ...MEMOIRE_DEFAUT };
  return { mode: o.mode, noms: o.noms, orbites: o.orbites, heures: o.heures, zones: o.zones };
}

export function ecrireMemoire(etat: MemoireCarte): string {
  return JSON.stringify({ mode: etat.mode, noms: etat.noms, orbites: etat.orbites, heures: etat.heures, zones: etat.zones });
}
