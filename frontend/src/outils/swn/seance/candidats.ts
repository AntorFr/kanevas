// Who may make a roll cited in the notes, with what the GM compares before choosing: the reading behind « Qui lance ? ». The
// figures are those the game system itself prepares the dice with (`candidatsJet`): nothing is worked out here.
import { candidatsJet, type CandidatsJet } from '../../../../../src/outils/swn/seance/jets';
import type { ContextePj } from '../../../../../src/outils/swn/seance/pj';
import type { AccesSeance } from '../../table/seance/donnees/port';
import { avecReglages, lireContexte } from './entites/monde';

/**
 * The characters who may make the roll `cle`, the strongest first, as the session stands now: never a ship nor an NPC. It fails as
 * any access does (`ErreurAcces`); a screen then keeps its list without figures, and the roll can still be made.
 */
export async function lireCandidatsJet(acces: AccesSeance, cle: string, lireCatalogue: (acces: AccesSeance, univers: number, seance: string) => Promise<ContextePj> = lireContexte): Promise<CandidatsJet> {
  const { univers, entete } = await acces.lireSeance();
  const [etats, lu] = await Promise.all([acces.lireEtats(), lireCatalogue(acces, univers, entete.cle)]);
  return candidatsJet({
    etat: <T,>(espace: string) => (Object.hasOwn(etats, espace) ? etats[espace]!.etat as T : undefined),
    espaces: (prefixe) => Object.keys(etats).filter((e) => e.startsWith(prefixe)).sort(),
    element: () => undefined, participant: () => undefined, systeme: avecReglages(lu, etats)!,
  }, cle);
}
