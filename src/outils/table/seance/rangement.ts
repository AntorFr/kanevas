import type { EpisodeFil, EtatFil } from './types-fil.js';

/**
 * How the GM tidies the list of what is played (`EtatFil.rangement`): another title, or out of the list. An episode is filed under
 * what it is born of: the element of preparation, or itself when improvised. A fight played anew keeps so the title given to it.
 */
const de = <T>(o: Readonly<Record<string, T>> | undefined, cle: string): T | undefined => (o && Object.hasOwn(o, cle) ? o[cle] : undefined);
type Lu = Pick<EtatFil, 'episodes' | 'rangement'>;

/** The key an episode, or an element not opened yet, is filed under. */
export const rangeSous = (fil: Lu, cle: string): string => de<EpisodeFil>(fil.episodes, cle)?.element ?? cle;
/** The title the GM gave, `undefined` when it is still the prepared one. */
export const titreDonne = (fil: Lu, cle: string): string | undefined => de(fil.rangement?.titres, rangeSous(fil, cle));
/** Whether the GM took it out of the list. */
export const estRetire = (fil: Lu, cle: string): boolean => de(fil.rangement?.retires, rangeSous(fil, cle)) === true;
/** The episodes under way that are still in the list, with their keys. */
export const episodesEnCours = (fil: Lu): [string, EpisodeFil][] =>
  Object.entries(fil.episodes).filter(([cle, e]) => e.statut === 'en_cours' && !estRetire(fil, cle));
