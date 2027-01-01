// BREAKING A LEASE (session model § 11.1), on the SITE and by a GM alone: the device that holds the session is lost, or will not
// bring it back. The session is written here again. Nothing the device played is lost: when it comes back, its lines are filed
// apart. The bridge has no such message, and the server refuses it to a token.
import { schemaBail, type Bail } from '../../../../../../src/outils/table/seance/paquet';
import { appeler } from '../../../../api';
import { adressesSeance, erreurDuServeur, type Reseau } from './http';

/**
 * Breaks the lease of pen `plume`: the one the screen shows, never « the one under way », which may have become another
 * device's since. Rejects with an `ErreurAcces`.
 */
export async function rompreBail(univers: number, cle: string, plume: string, reseau: Reseau = {}): Promise<Bail> {
  try {
    return schemaBail.parse(await (reseau.appeler ?? appeler)<unknown>('DELETE', `${adressesSeance(univers).seance(cle)}/bail?bail=${encodeURIComponent(plume)}&rompre=1`));
  } catch (e) {
    throw erreurDuServeur(e);
  }
}
