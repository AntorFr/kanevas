import { itemsSysteme, itemsTypesSysteme } from './items';
import type { SystemeComplet } from './types';

/**
 * The landing rule of a system (E-15, AD-espace-systeme-5), a pure function of the system read, the account's admin
 * flag and `?mode=joueur`: the first entry the account sees — the first activated type, else « Paramètres »,
 * else « Membres » (the admin with no role, who reads nothing else). `null` when the account sees none.
 * The registry plays no part: an address whose screen is not registered yet is still the landing.
 */
export function atterrissage(systeme: SystemeComplet, admin: boolean, modeJoueur: boolean): string | null {
  const premiere = [...(itemsTypesSysteme(systeme) ?? []), ...itemsSysteme(systeme, admin)][0];
  if (!premiere) return null;
  return premiere.chemin(systeme.id) + (modeJoueur ? '?mode=joueur' : '');
}
