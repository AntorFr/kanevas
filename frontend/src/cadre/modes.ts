import type { LucideIcon } from 'lucide-react';

/**
 * A mode a tool declares (AD-surfaces-3): another address of the same tool, reached in place by the frame's mode control.
 * `chemin` is an absolute address; a `:param` in it is filled from the params of the current route.
 */
export interface ModeOutil {
  cle: string;
  libelle: string;
  icone: LucideIcon;
  chemin: string;
  /** Only a GM has this mode (a GM in Player mode has it no more). */
  role?: 'mj';
  /** Absent while the GM views as a player, whatever the role. */
  horsModeJoueur?: boolean;
}

/** The modes open to this reader: the role is the one read from the universe, `modeJoueur` the GM's Player mode. A tool without `modes` has none. */
export function modesOuverts(modes: readonly ModeOutil[] | undefined, role: 'mj' | 'joueur' | undefined, modeJoueur: boolean): ModeOutil[] {
  if (!modes || role === undefined) return [];
  const mj = role === 'mj' && !modeJoueur;
  return modes.filter((m) => (m.role !== 'mj' || mj) && !(m.horsModeJoueur && modeJoueur));
}

/** The control is drawn for two modes or more — a lone segment says nothing. */
export const controleDessine = (ouverts: readonly ModeOutil[]) => ouverts.length >= 2;

/** The address of a mode: its `:param`s filled from the route's params. */
export function cheminDuMode(mode: ModeOutil, params: Readonly<Record<string, string | undefined>>): string {
  return mode.chemin.replace(/:([A-Za-z_]+)/g, (tout, nom: string) => (params[nom] !== undefined ? encodeURIComponent(params[nom]!) : tout));
}
