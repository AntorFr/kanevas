import type { Db } from '../../db/db.js';
import type { DonneesOutil, LigneDonnees, Portee } from '../../outils/declaration.js';
import { ErreurService } from '../erreurs.js';

/**
 * Counting and erasing what the session of play keeps (`donnees` of its declaration, AD-135), the end of the journal of one
 * session, and what becomes of a delegation when a member leaves.
 *
 * An entry is never deleted alone: the base refuses it. What goes is the row of `seance_journaux`, whose cascade takes the entries,
 * the projections and the durable actions. The journals therefore ALWAYS go before the sessions, which would only untie them.
 */

/** What of a universe is counted, in the order it is told. The other tables follow one of these by their cascades. */
const COMPTES = [
  { cle: 'seances', singulier: 'séance', pluriel: 'séances', sql: 'SELECT COUNT(*) AS n FROM seance_seances WHERE univers_id = ?' },
  { cle: 'elements', singulier: 'élément de préparation', pluriel: 'éléments de préparation', sql: 'SELECT COUNT(*) AS n FROM seance_elements WHERE univers_id = ?' },
  { cle: 'entrees', singulier: 'entrée de journal', pluriel: 'entrées de journal',
    sql: 'SELECT COUNT(*) AS n FROM seance_entrees WHERE journal_id IN (SELECT id FROM seance_journaux WHERE univers_id = ?)' },
  { cle: 'annexes', singulier: 'journal rapporté à part', pluriel: 'journaux rapportés à part',
    sql: "SELECT COUNT(*) AS n FROM seance_journaux WHERE univers_id = ? AND genre IN ('branche', 'orphelin')" },
  { cle: 'artefacts', singulier: 'affichage animé', pluriel: 'affichages animés', sql: 'SELECT COUNT(*) AS n FROM seance_artefacts WHERE univers_id = ?' },
] as const;

/** `donnees` of the tool `table/seance`. Nothing is kept at the level of a game system. The files of the displays stay in the media library. */
export const donneesSeance: DonneesOutil = {
  compter(db: Db, portee: Portee): LigneDonnees[] {
    if (portee.niveau !== 'univers') return [];
    return COMPTES.map(({ sql, ...l }) => ({ ...l, nombre: (db.prepare(sql).get(portee.universId) as { n: number }).n }));
  },
  effacer(db: Db, portee: Portee): void {
    if (portee.niveau !== 'univers') return;
    db.prepare('DELETE FROM seance_journaux WHERE univers_id = ?').run(portee.universId);
    db.prepare('DELETE FROM seance_seances WHERE univers_id = ?').run(portee.universId);
    db.prepare('DELETE FROM seance_elements WHERE univers_id = ?').run(portee.universId);
    db.prepare('DELETE FROM seance_artefacts WHERE univers_id = ?').run(portee.universId);
  },
};

/**
 * Erases the journal of ONE session, whole, before its row goes (§ 2.3): the service that deletes the session calls this first,
 * in the same transaction. Refused while a branch is not settled: what was played there would be lost from sight. The
 * settled branches and the orphans stay; the end of the session unties them. The lease is the caller's guard.
 */
export function retirerJournal(db: Db, seanceId: number): void {
  if (db.prepare("SELECT 1 FROM seance_journaux WHERE seance_id = ? AND genre = 'branche' AND regle_le IS NULL").get(seanceId)) {
    throw new ErreurService('conflit', 'Une branche de cette séance n’est pas réglée : réglez-la d’abord.', 'branche_non_reglee');
  }
  db.prepare("DELETE FROM seance_journaux WHERE seance_id = ? AND genre = 'seance'").run(seanceId);
}

/**
 * The hook `membreRetire` of the declaration (§ 2.3, § 10.2): what was handed to this account in the sessions of the universe is
 * taken back. The account itself stays, so no cascade of the base would do it. The links of a tool are taken back by that tool.
 */
export function retirerDelegations(db: Db, universId: number, compteId: number): void {
  db.prepare('UPDATE seance_participants SET compte_id = NULL WHERE compte_id = ? AND seance_id IN (SELECT id FROM seance_seances WHERE univers_id = ?)')
    .run(compteId, universId);
}
