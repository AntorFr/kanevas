import { LIGNES_UNIVERS } from '../menu';

/** The address of a line of the menu, from the menu's own table (the frame names no address). */
const adresseDe = (cle: string, ref: number | string): string => LIGNES_UNIVERS.find((l) => l.cle === cle)!.chemin(ref);

/** The settings of a universe, where the GM sets the types. */
export const adresseParametres = (ref: number | string): string => adresseDe('parametres', ref);
