// What the GM reads when a gesture was not written (`port.ts`, `CODES_ERREUR_ACCES`), and why a key of play is off.
import type { Bail } from '../../../../../../src/outils/table/seance/paquet';
import { ecritureOuverte, type EtatAcces, type SeanceJouee } from '../donnees/port';

/** The failure of a gesture, for the GM: the one wording of the screen (`../gestes.ts`). */
export { direEchec } from '../gestes';

/** Why nothing can be written now, `null` when it can. `bail` online is another device's: it holds the session. */
export function raisonFermee(etat: EtatAcces, seance: Pick<SeanceJouee, 'bail' | 'entete'>): string | null {
  if (!ecritureOuverte(etat)) return etat.mode === 'serveur' ? 'Connexion perdue' : 'La séance remonte vers le site';
  if (etat.mode === 'serveur' && seance.bail !== null) return `Séance emportée sur « ${nomAppareil(seance.bail)} »`;
  return seance.entete.statut === 'close' ? 'La séance est close' : null;
}
const nomAppareil = (b: Bail): string => b.appareil || 'un appareil';
