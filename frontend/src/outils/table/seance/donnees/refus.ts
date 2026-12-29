// How a refusal of play is said to the screens (`port.ts`), the same online and in the app. Apart from the engine, so that the
// page that plays online does not load the core.
import { ErreurAcces, type RefusDeJeu } from './port';

/** The refusals that say the SCREEN sent something wrong: a fault of the page, never a gesture of the GM. */
const FAUTES_DE_PAGE: readonly string[] = ['donnees_invalides', 'lot_invalide', 'commande_invalide', 'champ_interdit'];

/** The failure for a refusal of the core, of a module, or of the service that plays. */
export function erreurDuRefus(refus: RefusDeJeu): ErreurAcces {
  if (FAUTES_DE_PAGE.includes(refus.code)) return new ErreurAcces('invalide', `${refus.code} ${refus.champ ?? ''}: ${refus.raison}`);
  return new ErreurAcces('refuse', refus.code, { code: refus.code, raison: refus.raison, ...(refus.champ === undefined ? {} : { champ: refus.champ }) });
}
