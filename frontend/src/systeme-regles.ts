import { itemsFixesSysteme, itemsSysteme, itemsTypesSysteme } from './items';
import type { SystemeComplet } from './types';

/**
 * The landing rule of a system (E-15, AD-espace-systeme-5), a pure function of the system read, the account's admin
 * flag and `?mode=joueur`: the first activated type, else « Paramètres », else « Vos univers », else « Membres ».
 * `null` when the account sees none. The registry plays no part: an address whose screen is not registered yet is
 * still the landing (« Vos univers » is not, for now: « Page introuvable. »).
 */
export function atterrissage(systeme: SystemeComplet, admin: boolean, modeJoueur: boolean): string | null {
  const type = (itemsTypesSysteme(systeme) ?? [])[0];
  const reglages = itemsSysteme(systeme, admin, modeJoueur);
  const parLibelle = (l: string) => reglages.find((i) => i.libelle === l);
  const premiere = type ?? parLibelle('Paramètres') ?? itemsFixesSysteme(systeme, admin, modeJoueur)[0] ?? parLibelle('Membres');
  if (!premiere) return null;
  return premiere.chemin(systeme.id) + (modeJoueur ? '?mode=joueur' : '');
}
