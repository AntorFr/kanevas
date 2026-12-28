// The example session with the module of the fight on the ground, PLAYED by the real engine of the page: for the tests of this folder
// alone, never imported by a screen. The characters are those of `../entites/essai-entites`; the fight of the example is over, so a
// test plays it anew. The dice are given by the caller when it wants to know what falls.
import type { Bail, Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { Hasard, ModuleSeance } from '../../../../../../src/outils/table/seance/contrat';
import { sol } from '../../../../../../src/outils/swn/seance/sol';
import { depotMemoire, type DepotMemoire } from '../../../table/seance/donnees/depot-memoire';
import { monterJeu } from '../../../table/seance/donnees/jeu';
import { accesMoteur } from '../../../table/seance/donnees/moteur';
import type { AccesSeance } from '../../../table/seance/donnees/port';
import type { OutilSeance } from '../../../table/seance/modules';
import { CONTEXTE_ESSAI, OUTIL_ESSAI, paquetEssai } from '../entites/essai-entites';

/** The entities of the game system and its fight on the ground, as the page will register their pure rules. */
export const OUTIL_SOL: OutilSeance = {
  ...OUTIL_ESSAI,
  regles: async () => {
    const regles = await OUTIL_ESSAI.regles!();
    return { ...regles, modules: () => [...regles.modules(), sol as unknown as ModuleSeance] };
  },
};

/** The invented catalogue with one power more: the technique « echo », of the psychic, throws a shot again. */
export const CONTEXTE_REPONSE = structuredClone(CONTEXTE_ESSAI);
(CONTEXTE_REPONSE.personnages.catalogue.natures.techniques!.find((t) => t.cle === 'echo')!.donnees as Record<string, unknown>).relance_defensive = true;
/** The package with another catalogue. */
export const avecContexte = (ctx: typeof CONTEXTE_ESSAI) => (paquet: Paquet): Paquet => ({ ...paquet, contributions: { ...paquet.contributions, 'swn/seance': { ...(paquet.contributions['swn/seance'] as object), ...ctx } } });

/** The access of the GM on that package, played by the page, and the store under it: `depot.accesVue()` is the players' screen. */
export function jouerSol(paquet: Paquet, bail: Bail, options: { univers?: number; adresseMedia?: (ref: string) => string; hasard?: Hasard; retoucher?: (paquet: Paquet) => Paquet } = {}): { acces: AccesSeance; depot: DepotMemoire } {
  const depot = depotMemoire({ univers: options.univers ?? 1, paquet: (options.retoucher ?? ((p) => p))(paquetEssai(paquet)), bail, ...(options.adresseMedia ? { adresseMedia: options.adresseMedia } : {}) });
  return { acces: accesMoteur({ depot, monter: (p) => monterJeu(p, [OUTIL_SOL]), ...(options.hasard ? { hasard: options.hasard } : {}) }), depot };
}

/** The same dice at every run: what the page plays, and its pictures, do not change by chance. */
export { hasardSeme } from '../../../../../../src/outils/table/seance/monde-noyau';
