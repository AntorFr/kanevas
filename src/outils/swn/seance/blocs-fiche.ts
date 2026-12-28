import type { Db } from '../../../db/db.js';
import { ErreurService } from '../../../services/erreurs.js';
import { profilsDeFiche } from '../../../services/swn/catalogue-seance.js';
import type { Acteur } from '../../../services/types.js';
import type { BlocFiche, LigneBlocFiche } from '../../declaration.js';

/** What this block reads of a combat sheet: its name and its key. */
interface CombatNomme { cle: string; nom: string }
/**
 * The two reads of the combat sheets by lore sheet (`combatDeFiche`, `listerFichesCombat` of
 * `services/swn/lecture-combat.ts`), handed over once the application is up: that file reaches the designs and the sheets, so
 * the declaration that carries this block cannot import it (a cycle). The module `swn` lays them with its routes; until then
 * the block has the profiles alone.
 */
export interface LecturesCombat {
  combatDeFiche(db: Db, acteur: Acteur, universId: number, reference: string): CombatNomme | null;
  listerFichesCombat(db: Db, acteur: Acteur, universId: number, options: { appartient: string }): CombatNomme[];
}
let combats: LecturesCombat | undefined;
export function brancherBlocCombats(lectures: LecturesCombat): void { combats = lectures; }

/** What the reader has not is no line, and nothing says there was one. */
function ouRien<T>(lire: () => T): T | null {
  try { return lire(); } catch (e) {
    if (e instanceof ErreurService && e.code === 'introuvable') return null;
    throw e;
  }
}

/** The address of an element on the page of the catalogues (`frontend/src/outils/swn/seance/catalogues`). */
const adresse = (universId: number, onglet: 'profils' | 'vaisseaux', cle: string): string => `/univers/${universId}/outils/swn/seance?onglet=${onglet}&element=${encodeURIComponent(cle)}`;

/**
 * The block « Combat » of a lore sheet (session model § 6.1, § 6.6): the profile that IS this character, the combat sheet of
 * this ship, then the profiles and the ships that belong to it (a faction, a people, a place). Read under the reader's rights
 * by the services of the two catalogues. The profiles are the GM's alone: their page answers nobody else, so a line would name
 * to a player what he cannot open. `null` when nothing is left to show.
 */
export function blocCombat(db: Db, acteur: Acteur, universId: number, ficheId: number): BlocFiche | null {
  const reference = String(ficheId);
  const lignes: LigneBlocFiche[] = [];
  const dire = (quoi: string, onglet: 'profils' | 'vaisseaux', e: CombatNomme) => { lignes.push({ texte: `${quoi} : ${e.nom}`, adresse: adresse(universId, onglet, e.cle) }); };

  const profils = ouRien(() => profilsDeFiche(db, acteur, universId, reference));
  // The service gives the figures to a GM outside player mode only: that is who reads them.
  const duMJ = <T extends { donnees?: unknown }>(p: T | null | undefined): p is T => p?.donnees !== undefined;
  const vaisseau = ouRien(() => combats?.combatDeFiche(db, acteur, universId, reference) ?? null);
  const flotte = (ouRien(() => combats?.listerFichesCombat(db, acteur, universId, { appartient: reference }) ?? null) ?? []).filter((v) => v.cle !== vaisseau?.cle);

  if (duMJ(profils?.fiche)) dire('Profil de combat', 'profils', profils.fiche);
  if (vaisseau) dire('Fiche de combat', 'vaisseaux', vaisseau);
  for (const p of profils?.rattaches ?? []) if (duMJ(p)) dire('Profil rattaché', 'profils', p);
  for (const v of flotte) dire('Vaisseau rattaché', 'vaisseaux', v);
  return lignes.length === 0 ? null : { cle: 'combat', titre: 'Combat', lignes };
}
