import type { Db } from '../../db/db.js';
import { invalide } from '../erreurs.js';
import { expiree, LIGNES_PAR_PAGE, SELECT_LIGNE, type LigneRow } from '../historique.js';
import type { Acteur } from '../types.js';
import { detailsDeNiveau, exigerPersonnageLisible, resumesEquipement, type DetailNiveau } from './personnages.js';

// ---- the journal of a character (AD-personnages-socle-7) ----

export interface LigneJournalPersonnage {
  id: number;
  date: string;
  auteur: { nom: string } | { jeton: string } | 'assistant' | 'import';
  /** The gesture's name; `null` when the write carried none (the browser reads « inconnu »). */
  geste: string | null;
  /** The values before, kept 30 days; absent once purged or past the delay. */
  valeurAvant?: unknown;
  /** What a level gesture named; absent with `valeurAvant`. */
  detail?: DetailNiveau;
  /** An equipment gesture in words; the gesture alone once the value before is gone. */
  resume?: string;
}

/**
 * The lines of a character, newest first, 100 per page; `avant` is the id of the last line already read. Allowed only while
 * `peut(lire)` holds now, with the same `introuvable` as the character: a former player of the link gets nothing, a new one
 * reads the lines from before him.
 */
export function lireJournalPersonnage(
  db: Db,
  acteur: Acteur,
  universId: number,
  personnageId: number,
  options: { avant?: number } = {},
  maintenant: Date = new Date(),
): LigneJournalPersonnage[] {
  exigerPersonnageLisible(db, acteur, universId, personnageId);
  const avant = options.avant;
  if (avant !== undefined && !(Number.isInteger(avant) && avant >= 1)) throw invalide('Curseur invalide.');
  const rows = db.prepare(`${SELECT_LIGNE} WHERE h.personnage_id = ? AND h.univers_id = ?${avant === undefined ? '' : ' AND h.id < ?'}
    ORDER BY h.id DESC LIMIT ${LIGNES_PAR_PAGE}`)
    .all(...[personnageId, universId, ...(avant === undefined ? [] : [avant])]) as (LigneRow & { geste: string | null })[];
  const details = detailsDeNiveau(db, universId, rows.filter((l) => !expiree(l, maintenant)));
  const resumes = resumesEquipement(db, universId, rows, (l) => !expiree(l, maintenant));
  return rows.map((l): LigneJournalPersonnage => {
    const auteur: LigneJournalPersonnage['auteur'] = l.origine === 'assistant' ? 'assistant'
      : l.origine === 'import' && l.compte_id === null && l.jeton_id === null ? 'import'
      : l.jeton_id !== null ? { jeton: l.jeton_nom ?? '' }
      : { nom: l.compte_nom ?? '' };
    const ligne: LigneJournalPersonnage = { id: l.id, date: l.cree_le, auteur, geste: l.geste };
    if (!expiree(l, maintenant)) ligne.valeurAvant = JSON.parse(l.valeur_avant!);
    const detail = details.get(l.id);
    if (detail) ligne.detail = detail;
    const resume = resumes.get(l.id);
    if (resume !== undefined) ligne.resume = resume;
    return ligne;
  });
}
