// What the GM reads when a gesture was not written (`port.ts`, `CODES_ERREUR_ACCES`), and why a key of play is off.
import type { Bail } from '../../../../../../src/outils/table/seance/paquet';
import { ecritureOuverte, estErreurAcces, type EtatAcces, type CodeErreurAcces, type SeanceJouee } from '../donnees/port';

const DITS: Readonly<Record<Exclude<CodeErreurAcces, 'refuse'>, string>> = {
  introuvable: 'Cette séance n’est plus là.',
  seance_perimee: 'La séance a changé entre-temps. Rien n’a été écrit : recommencez.',
  seance_emportee: 'La séance est emportée sur un appareil. Rien n’a été écrit.',
  partie_verrouillee: 'La séance remonte vers le site : cet appareil n’y écrit plus.',
  invalide: 'Ce geste n’a pas été compris. Rien n’a été écrit.',
  indisponible: 'Le geste n’est pas passé. Rien n’a été écrit : recommencez.',
};

/** The failure of a gesture, for the GM. A refusal of play has its own reason, which its module wrote. */
export function direEchec(e: unknown): string {
  if (!estErreurAcces(e)) return DITS.indisponible;
  return e.code === 'refuse' ? (e.refus?.raison ?? DITS.indisponible) : DITS[e.code];
}

/** Why nothing can be written now, `null` when it can. `bail` online is another device's: it holds the session. */
export function raisonFermee(etat: EtatAcces, seance: Pick<SeanceJouee, 'bail' | 'entete'>): string | null {
  if (!ecritureOuverte(etat)) return etat.mode === 'serveur' ? 'Connexion perdue' : 'La séance remonte vers le site';
  if (etat.mode === 'serveur' && seance.bail !== null) return `Séance emportée sur « ${nomAppareil(seance.bail)} »`;
  return seance.entete.statut === 'close' ? 'La séance est close' : null;
}
const nomAppareil = (b: Bail): string => b.appareil || 'un appareil';
