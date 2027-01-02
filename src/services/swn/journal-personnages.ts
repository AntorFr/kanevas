import type { Db } from '../../db/db.js';
import { roleDe } from '../droits.js';
import { introuvable, invalide } from '../erreurs.js';
import { expiree, LIGNES_PAR_PAGE, SELECT_LIGNE, type LigneRow } from '../historique.js';
import type { Acteur } from '../types.js';
import { detailsDeNiveau, exigerPersonnageLisible, motsDeBrouillon, type DetailNiveau } from './personnages.js';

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
  /** What a line of a draft changed, in words; absent once its values are purged. */
  mots?: string;
}

type Ligne = LigneRow & { geste: string | null };

const verifierCurseur = (avant: number | undefined) => {
  if (avant !== undefined && !(Number.isInteger(avant) && avant >= 1)) throw invalide('Curseur invalide.');
};

/** The fields every line of a journal has. */
function ligneDeJournal(l: Ligne, maintenant: Date): LigneJournalPersonnage {
  const auteur: LigneJournalPersonnage['auteur'] = l.origine === 'assistant' ? 'assistant'
    : l.origine === 'import' && l.compte_id === null && l.jeton_id === null ? 'import'
    : l.jeton_id !== null ? { jeton: l.jeton_nom ?? '' }
    : { nom: l.compte_nom ?? '' };
  const ligne: LigneJournalPersonnage = { id: l.id, date: l.cree_le, auteur, geste: l.geste };
  if (!expiree(l, maintenant)) ligne.valeurAvant = JSON.parse(l.valeur_avant!);
  return ligne;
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
  verifierCurseur(avant);
  const rows = db.prepare(`${SELECT_LIGNE} WHERE h.personnage_id = ? AND h.univers_id = ?${avant === undefined ? '' : ' AND h.id < ?'}
    ORDER BY h.id DESC LIMIT ${LIGNES_PAR_PAGE}`)
    .all(...[personnageId, universId, ...(avant === undefined ? [] : [avant])]) as (LigneRow & { geste: string | null })[];
  const details = detailsDeNiveau(db, universId, rows.filter((l) => !expiree(l, maintenant)));
  return rows.map((l): LigneJournalPersonnage => {
    const ligne = ligneDeJournal(l, maintenant);
    const detail = details.get(l.id);
    if (detail) ligne.detail = detail;
    return ligne;
  });
}

/**
 * The lines of the caller's own draft in the universe (AD-personnages-creer-5), newest first, paged like a character's. A write
 * that moved the step alone says nothing and is left out; a creation's or an abandoned draft's lines stay.
 */
export function lireJournalBrouillon(
  db: Db,
  acteur: Acteur,
  universId: number,
  options: { avant?: number } = {},
  maintenant: Date = new Date(),
): LigneJournalPersonnage[] {
  if (roleDe(db, universId, acteur.compteId) === null) throw introuvable();
  const avant = options.avant;
  verifierCurseur(avant);
  const rows = db.prepare(`${SELECT_LIGNE} WHERE h.univers_id = ? AND h.compte_id = ? AND h.objet = 'brouillon'
    AND NOT (h.action = 'modifiee' AND h.valeur_avant IS NOT NULL AND json_type(h.valeur_avant, '$.choix') IS NULL)
    ${avant === undefined ? '' : 'AND h.id < ?'} ORDER BY h.id DESC LIMIT ${LIGNES_PAR_PAGE}`)
    .all(...[universId, acteur.compteId, ...(avant === undefined ? [] : [avant])]) as Ligne[];
  // A draft's first line keeps no former value: only its age ends its words.
  const mots = motsDeBrouillon(db, acteur, universId,
    rows.filter((l) => !expiree(l.action === 'creee' ? { ...l, valeur_avant: '' } : l, maintenant)));
  return rows.map((l): LigneJournalPersonnage => {
    const ligne = ligneDeJournal(l, maintenant);
    const dit = mots.get(l.id);
    if (dit !== undefined) ligne.mots = dit;
    return ligne;
  });
}
