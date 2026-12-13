import type { Db } from '../db/db.js';
import { estId } from './cles-forme.js';
import { resoudreFiche } from './cles.js';
import { introuvable } from './erreurs.js';
import { poserSonsDeSection, sonsDeSection, type EntreeSon, type EntreeSonSaisie } from './sons.js';
import type { Acteur } from './types.js';

/**
 * The placing of a section's sounds for the token door (AD-sons-api-1): the sheet and the section are named by id or by key,
 * the rest is `poserSonsDeSection` (the same service as the screen's, AD-sons-7), which owns both guards, the import of a
 * sound seen only in the global library and the refusal of an unknown key. Only the reference is resolved here; `change`
 * tells whether the list differs from the one it replaces, so a replay counts « inchangée ».
 */
export function placerSonsParReference(
  db: Db,
  acteur: Acteur,
  universId: number,
  fiche: string,
  section: string,
  entrees: readonly EntreeSonSaisie[],
): { sons: EntreeSon[]; change: boolean } {
  const ficheId = estId(fiche) ? Number(fiche) : resoudreFiche(db, universId, fiche, acteur.compteId)?.id;
  if (ficheId === undefined || !Number.isSafeInteger(ficheId)) throw introuvable();
  let sectionId: number;
  if (estId(section)) sectionId = Number(section);
  else {
    const ligne = db.prepare('SELECT id FROM sections WHERE fiche_id = ? AND cle = ?').get(ficheId, section) as { id: number } | undefined;
    if (!ligne) throw introuvable();
    sectionId = ligne.id;
  }
  const avant = JSON.stringify(sonsDeSection(db, acteur, sectionId));
  const sons = poserSonsDeSection(db, acteur, universId, ficheId, sectionId, entrees);
  return { sons, change: JSON.stringify(sons) !== avant };
}
