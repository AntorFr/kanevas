/** Modes of the system and galaxy maps (AD-modes-1, AD-rendu-7). Pure: no React, no address, no storage. */

export type Mode = 'consulter' | 'voyage' | 'edition';
export type RoleCarte = 'mj' | 'joueur';

export const MODES: readonly Mode[] = ['consulter', 'voyage', 'edition'];

export const estMode = (v: unknown): v is Mode => typeof v === 'string' && (MODES as readonly string[]).includes(v);

/** The modes the role offers; « edition » only to a GM outside Player mode. */
export function modesDe(role: RoleCarte | null | undefined, modeJoueur: boolean): Mode[] {
  return role === 'mj' && !modeJoueur ? ['consulter', 'voyage', 'edition'] : ['consulter', 'voyage'];
}

/** `?mode=` of an address, or `null` when the parameter is absent. */
function valeurDansAdresse(search: string): string | null {
  return new URLSearchParams(search).get('mode');
}

/** The mode written in the address; an absent, unknown or not offered value gives `consulter`. */
export function modeDeLAdresse(search: string, modes: readonly Mode[]): Mode {
  const v = valeurDansAdresse(search);
  return estMode(v) && modes.includes(v) ? v : 'consulter';
}

/** Address present → the address; absent → the remembered mode if offered; else `consulter`. */
export function modeInitial(search: string, memorise: Mode | null | undefined, modes: readonly Mode[]): Mode {
  if (valeurDansAdresse(search) !== null) return modeDeLAdresse(search, modes);
  return memorise && modes.includes(memorise) ? memorise : 'consulter';
}

/** The search string with `?mode=` set for `mode`; `consulter` removes it. The other parameters are kept. Starts with `?` or is empty. */
export function ecrireModeAdresse(search: string, mode: Mode): string {
  const p = new URLSearchParams(search);
  if (mode === 'consulter') p.delete('mode');
  else p.set('mode', mode);
  const s = p.toString();
  return s === '' ? '' : `?${s}`;
}

/** The two modes of the surface frame's control (AD-cartes-rendu-2): « Explorer » covers `consulter` and `voyage`, « Éditer » is `edition`. */
export type ModeCadre = 'explorer' | 'editer';

/** The frame's modes for the modes a role offers: two for a GM outside Player mode, one otherwise. */
export function modesCadre(modes: readonly Mode[]): ModeCadre[] {
  return modes.includes('edition') ? ['explorer', 'editer'] : ['explorer'];
}

/** The frame's mode a map mode belongs to. */
export const modeCadre = (mode: Mode): ModeCadre => (mode === 'edition' ? 'editer' : 'explorer');
