// The example session with the module of the fight on the ground, PLAYED by the real engine of the page: for the tests of this folder
// alone, never imported by a screen. The characters are those of `../entites/essai-entites`; the fight of the example is over, so a
// test plays it anew. The dice are given by the caller when it wants to know what falls.
import type { Bail, Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { Hasard } from '../../../../../../src/outils/table/seance/contrat';
import { depotMemoire, type DepotMemoire } from '../../../table/seance/donnees/depot-memoire';
import { monterJeu } from '../../../table/seance/donnees/jeu';
import { accesMoteur } from '../../../table/seance/donnees/moteur';
import type { AccesSeance } from '../../../table/seance/donnees/port';
import { CONTEXTE_ESSAI, OUTIL_ESSAI, paquetEssai } from '../entites/essai-entites';

/**
 * The invented catalogue with what answers a blow: of the psychic, the technique « echo » throws the shot again (the older mark) and
 * « nappe » absorbs some of it; the class of the warrior cancels one per scene, on the same use as « Toucher quand même ».
 */
export const CONTEXTE_REPONSE = structuredClone(CONTEXTE_ESSAI);
const marquer = (nature: 'techniques' | 'classes', cle: string, marque: object): void => { Object.assign(CONTEXTE_REPONSE.personnages.catalogue.natures[nature]!.find((x) => x.cle === cle)!.donnees!, marque); };
marquer('techniques', 'echo', { relance_defensive: true });
marquer('techniques', 'nappe', { defense: { effet: 'absorbe', absorbe: '1d6', cout: { effort: 1, duree: 'jour' } } });
marquer('classes', 'guerrier', { defense: { effet: 'annule', frequence: 'scene', usage: 'rate-touche', nom: 'Bonne étoile' } });
/** The package with another catalogue. */
export const avecContexte = (ctx: typeof CONTEXTE_ESSAI) => (paquet: Paquet): Paquet => ({ ...paquet, contributions: { ...paquet.contributions, 'swn/seance': { ...(paquet.contributions['swn/seance'] as object), ...ctx } } });

/** The access of the GM on that package, played by the page, and the store under it: `depot.accesVue()` is the players' screen. */
export function jouerSol(paquet: Paquet, bail: Bail, options: { univers?: number; adresseMedia?: (ref: string) => string; hasard?: Hasard; retoucher?: (paquet: Paquet) => Paquet } = {}): { acces: AccesSeance; depot: DepotMemoire } {
  const depot = depotMemoire({ univers: options.univers ?? 1, paquet: (options.retoucher ?? ((p) => p))(paquetEssai(paquet)), bail, ...(options.adresseMedia ? { adresseMedia: options.adresseMedia } : {}) });
  return { acces: accesMoteur({ depot, monter: (p) => monterJeu(p, [OUTIL_ESSAI]), ...(options.hasard ? { hasard: options.hasard } : {}) }), depot };
}

/** The same dice at every run: what the page plays, and its pictures, do not change by chance. */
export { hasardSeme } from '../../../../../../src/outils/table/seance/monde-noyau';
