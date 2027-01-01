// The report on the page (session model § 4.5): what the session proposes to give back to the sheets, and the choices of the GM
// for one participant. A gesture the accesses of `port.ts` do not have, for it exists ONLINE only: in the app the session comes
// back to the site first, and the panel says so without asking anything here.
import type { ChoixReport } from '../../../../../../src/outils/table/seance/contrat';
import type { LotReponse } from '../../../../../../src/outils/table/seance/portes';
import { REFUS_REPORT, type ReportEcrire, type ReportLu, type ReportParticipant } from '../../../../../../src/outils/table/seance/report';
import { appeler } from '../../../../api';
import { hasardDuNavigateur, jetonDeGeste } from './hasard';
import { adressesSeance, erreurDuServeur, type Reseau } from './http';
import { estErreurAcces } from './port';

export type { ReportLu, ReportParticipant };

/** The report of one session. Every failure is an `ErreurAcces`. */
export interface AccesReport {
  /** What the session proposes, participant by participant. It writes nothing. */
  lire(): Promise<ReportLu>;
  /** Writes the choices for one participant, as it was read: its sheet and the journal, or nothing. */
  ecrire(participant: Pick<ReportParticipant, 'cle' | 'empreinte'>, choix: ChoixReport[]): Promise<void>;
}

/** Whether a write was refused because the sheet or the session moved since it was read: nothing was written, read again. */
export const reportPerime = (e: unknown): boolean => estErreurAcces(e, 'seance_perimee') || (estErreurAcces(e, 'refuse') && e.refus?.code === REFUS_REPORT.perime);

/** The report of a session, over the server. */
export function accesReportHttp(univers: number, cle: string, reseau: Pick<Reseau, 'appeler' | 'hasard'> = {}): AccesReport {
  const url = `${adressesSeance(univers).seance(cle)}/report`;
  const demander = reseau.appeler ?? appeler;
  const hasard = reseau.hasard ?? hasardDuNavigateur();
  const api = async <T>(methode: string, corps?: unknown): Promise<T> => {
    try { return await demander<T>(methode, url, corps); } catch (e) { throw erreurDuServeur(e); }
  };
  /** A write whose answer never came. Asked again as it is, it keeps its token, and the server writes it once. */
  let enSuspens: { texte: string; geste: string } | null = null;
  return {
    lire: () => api<ReportLu>('GET'),
    async ecrire({ cle: participant, empreinte }, choix) {
      const lot = { participant, empreinte, choix };
      const texte = JSON.stringify(lot);
      const geste = enSuspens?.texte === texte ? enSuspens.geste : jetonDeGeste(hasard);
      enSuspens = null;
      const envoyer = () => api<LotReponse>('PUT', { geste, ...lot } satisfies ReportEcrire);
      try {
        await envoyer().catch((e: unknown) => { if (estErreurAcces(e, 'indisponible')) return envoyer(); throw e; });
      } catch (e) {
        if (estErreurAcces(e, 'indisponible')) enSuspens = { texte, geste };
        throw e;
      }
    },
  };
}
