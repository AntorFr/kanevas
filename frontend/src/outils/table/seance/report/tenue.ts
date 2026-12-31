// The panel of the report without React: what was read, what is being written, and what is said of it. One write at a time, and
// a reading after each, so that what is shown is what the server would accept.
import type { ChoixReport } from '../../../../../../src/outils/table/seance/contrat';
import type { ReportParticipant } from '../../../../../../src/outils/table/seance/report';
import { estErreurAcces } from '../donnees/port';
import { reportPerime, type AccesReport, type ReportLu } from '../donnees/report';
import { direEchec } from '../journal/echecs';

/** A message of the panel: what was written, or why nothing was. `participant` is whom it is about. */
export interface AvisReport { participant: string | null; echec: boolean; phrase: string }

export interface EtatReport {
  /** The last reading; `null` before the first one answers. */
  lu: ReportLu | null;
  /** The last reading failed: why. What was read before stays. */
  echec: string | null;
  /** The participant whose sheet is being written, `null` when none is. */
  ecrit: string | null;
  avis: AvisReport | null;
}

export interface TenueReport {
  etat(): EtatReport;
  abonner(f: () => void): () => void;
  relire(): Promise<void>;
  /** Writes these choices for a participant, then reads again. Does nothing while another write is under way. */
  ecrire(p: ReportParticipant, choix: ChoixReport[]): Promise<void>;
}

export const PERIME = 'La fiche ou la séance a changé entre-temps. Rien n’a été écrit : voici où elles en sont, vérifiez puis écrivez.';
const ECRITURE_PERDUE = 'La réponse n’est pas revenue. Écrivez de nouveau : rien ne sera compté deux fois.';

export function tenirReport(acces: AccesReport): TenueReport {
  let etat: EtatReport = { lu: null, echec: null, ecrit: null, avis: null };
  /** Grows at each reading: the answer of an older one is dropped. */
  let tour = 0;
  const abonnes = new Set<() => void>();
  const changer = (plus: Partial<EtatReport>): void => { etat = { ...etat, ...plus }; for (const f of [...abonnes]) f(); };

  async function relire(): Promise<void> {
    const moi = tour += 1;
    try {
      const lu = await acces.lire();
      if (moi === tour) changer({ lu, echec: null });
    } catch (e) {
      if (moi === tour) changer({ echec: estErreurAcces(e, 'introuvable') ? direEchec(e) : 'Le report n’a pas pu se lire.' });
    }
  }

  return {
    etat: () => etat,
    abonner(f) { const abonne = () => f(); abonnes.add(abonne); return () => void abonnes.delete(abonne); },
    relire,
    async ecrire(p, choix) {
      if (etat.ecrit !== null || choix.length === 0) return;
      changer({ ecrit: p.cle, avis: null });
      let avis: AvisReport = { participant: p.cle, echec: false, phrase: `${p.nom} : ${choix.length > 1 ? `${choix.length} lignes réglées` : 'une ligne réglée'}.` };
      let aRelire = true;
      try {
        await acces.ecrire(p, choix);
      } catch (e) {
        // The answer was lost: what was read stays as it is, so that the same choices go again under the same token.
        aRelire = !estErreurAcces(e, 'indisponible');
        avis = { participant: p.cle, echec: true, phrase: reportPerime(e) ? PERIME : aRelire ? direEchec(e) : ECRITURE_PERDUE };
      }
      if (aRelire) await relire();
      changer({ ecrit: null, avis });
    },
  };
}
