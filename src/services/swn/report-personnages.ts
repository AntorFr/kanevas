import type { Db } from '../../db/db.js';
import { conclureReportPj, preparerReportPj, proposerReportPj } from '../../outils/swn/seance/report.js';
import { modulePj, type AmorcePj, type ContextePj, type EtatPj } from '../../outils/swn/seance/pj.js';
import type { ChoixReport, LigneReport, ParticipantAReporter, ResultatReport } from '../../outils/table/seance/contrat.js';
import { exigerMJ } from '../droits.js';
import { ErreurService, refuse } from '../erreurs.js';
import type { Acteur } from '../types.js';
import { jouerPersonnage, remplacerParImport } from './personnages.js';
import { amorcerPersonnage, descendrePersonnages } from './table-personnages.js';

// The report of a player character (session model § 4.5, § 9.2): the adaptors of the genre `swn/pj` that the contribution of
// `swn/seance` calls. The comparison is pure (`outils/swn/seance/report.ts`); the sheet is read and written ONLY through the
// functions of the Characters tool, with its rights: no SQL here.
//
// The inventory and the credits go through `remplacerParImport`, the one function of that tool that writes them: the journal of
// the character then names the gesture « import ». The day the tool has a gesture to change the equipment, it is called here.

function garde(db: Db, acteur: Acteur, universId: number): void {
  exigerMJ(db, universId, acteur.compteId);
  if (acteur.modeJoueur) throw refuse();
}

/** What both functions read: the state of the character in session, their sheet as it is now, the context of the rules. */
function lire(db: Db, acteur: Acteur, universId: number, p: ParticipantAReporter, source: string): { etat: EtatPj; amorce: AmorcePj; ctx: ContextePj } {
  const lu = modulePj.valider(p.etat, undefined as unknown as ContextePj);
  if ('erreur' in lu) throw new ErreurService('invalide', 'L’état de ce personnage dans la séance ne se lit pas.', 'etat_invalide', lu.erreur.chemin);
  return { etat: lu.etat, amorce: amorcerPersonnage(db, acteur, universId, source), ctx: { personnages: descendrePersonnages(db, acteur, universId) } };
}

/** What the report proposes for a character; nothing for one without a sheet. */
export function proposerReportPersonnage(db: Db, acteur: Acteur, universId: number, p: ParticipantAReporter): LigneReport[] {
  garde(db, acteur, universId);
  if (p.source === null) return [];
  const { etat, amorce, ctx } = lire(db, acteur, universId, p, p.source);
  return proposerReportPj(etat, amorce, ctx, p.durables);
}

/**
 * Writes the choices of the GM on the sheet and gives back the deltas of the session. The comparison is made anew on the sheet
 * of now. The inventory goes first: the place and the charges of a new line are of the state of play, which only knows the
 * lines the history has. The caller files the entry in the same transaction; alone, this one is whole or nothing.
 */
export function reporterPersonnage(db: Db, acteur: Acteur, universId: number, p: ParticipantAReporter, choix: readonly ChoixReport[]): ResultatReport {
  garde(db, acteur, universId);
  const { source } = p;
  if (source === null) throw new ErreurService('invalide', 'Ce personnage n’a pas de fiche.', 'choix_invalide', 'choix');
  return db.transaction((): ResultatReport => {
    const { etat, amorce, ctx } = lire(db, acteur, universId, p, source);
    const r = preparerReportPj(etat, amorce, ctx, p.durables, choix);
    if ('refus' in r) throw new ErreurService('invalide', r.refus.raison, r.refus.code, r.refus.champ);
    const { id } = amorce.source;
    if (r.inventaire) remplacerParImport(db, acteur, id, { ...r.inventaire, xp: amorce.xp });
    if (r.jeu) jouerPersonnage(db, acteur, universId, id, { version_jeu: amorce.source.version_jeu, etat_jeu: r.jeu });
    return { ecarts: conclureReportPj(etat, p.espace, amorcerPersonnage(db, acteur, universId, source), ctx, r), durables: r.durables };
  })();
}
