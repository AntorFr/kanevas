// The example session with the rules of the space fight, played for real by the engine of the page: for the tests of this folder
// alone, never imported by a screen. The skills the posts roll are added to the INVENTED catalogue of `entites/essai-entites.ts`.
import type { Bail, Paquet } from '../../../../../../src/outils/table/seance/paquet';
import type { ModuleSeance } from '../../../../../../src/outils/table/seance/contrat';
import { genreEngagement } from '../../../../../../src/outils/swn/seance/elements-espace';
import { espace } from '../../../../../../src/outils/swn/seance/espace';
import type { EtatPj } from '../../../../../../src/outils/swn/seance/pj';
import { depotMemoire } from '../../../table/seance/donnees/depot-memoire';
import { monterJeu } from '../../../table/seance/donnees/jeu';
import { accesMoteur } from '../../../table/seance/donnees/moteur';
import type { AccesSeance } from '../../../table/seance/donnees/port';
import type { OutilSeance } from '../../../table/seance/modules';
import { CONTEXTE_ESSAI as DE_BASE, OUTIL_ESSAI as ENTITES, paquetEssai as avecPersonnages } from '../entites/essai-entites';

/** The skills of the posts (`REGLES_DE_POSTE`), which the invented catalogue names otherwise. */
const DE_POSTE = [['pilotage', 'Pilotage'], ['tir', 'Tir'], ['reparation', 'Réparation'], ['programmation', 'Programmation'], ['commandement', 'Commandement']].map(([cle, nom]) => ({ cle, nom, donnees: {} }));
export const CONTEXTE_ESSAI = structuredClone(DE_BASE);
(CONTEXTE_ESSAI.personnages.catalogue.natures.competences as unknown[]).push(...DE_POSTE);
/** What each of the four knows aboard. Mina was never taught anything of a ship: some of her keys are off. */
const NIVEAUX: Record<string, Record<string, number>> = { 'ilse-varn': { pilotage: 1, commandement: 1 }, 'dorian-hale': { tir: 1 }, 'teo-brandt': { reparation: 2 }, 'mina-ostrow': { programmation: 0 } };

/** The package of the example with these characters. */
export function paquetEssai(depart: Paquet): Paquet {
  const paquet = structuredClone(avecPersonnages(depart));
  const former = (etat: unknown, cle: string): void => {
    const { creation } = (etat as EtatPj).histoire as unknown as { creation: { instantane: { competences: Record<string, number> } } };
    Object.assign(creation.instantane.competences, NIVEAUX[cle]);
  };
  for (const cle of Object.keys(NIVEAUX)) {
    const lu = paquet.etats[`entite:pj.${cle}`]!;
    for (const etat of new Set([lu.etat, lu.pli, lu.depart])) if (etat) former(etat, cle);
    for (const { entree } of paquet.journal.entrees) for (const x of (entree as { ecarts?: { espace: string; chemin: string; apres?: unknown }[] }).ecarts ?? []) if (x.espace === `entite:pj.${cle}` && x.chemin === '') former(x.apres, cle);
  }
  const outil = paquet.contributions['swn/seance'] as object;
  return { ...paquet, contributions: { ...paquet.contributions, 'swn/seance': { ...outil, ...CONTEXTE_ESSAI } } };
}

/** The entities and the space fight, with their pure rules, as the page registers them. */
export const OUTIL_ESSAI: OutilSeance = {
  ...ENTITES, modules: { 'swn/espace': { phrases: espace.dire } },
  regles: async () => { const base = await ENTITES.regles!(); return { ...base, modules: () => [...base.modules(), espace as unknown as ModuleSeance], genresElement: [genreEngagement] }; },
};

/** The access of the GM on that package, played by the page, and what the players' screen is given of it. */
export function tableEssai(paquet: Paquet, bail: Bail, options: { univers?: number; adresseMedia?: (ref: string) => string } = {}): { acces: AccesSeance; montree: ReturnType<typeof depotMemoire>['montree'] } {
  const depot = depotMemoire({ univers: options.univers ?? 1, paquet: paquetEssai(paquet), bail, ...(options.adresseMedia ? { adresseMedia: options.adresseMedia } : {}) });
  return { acces: accesMoteur({ depot, monter: (p) => monterJeu(p, [OUTIL_ESSAI]) }), montree: () => depot.montree() };
}
export const accesEssai = (...x: Parameters<typeof tableEssai>): AccesSeance => tableEssai(...x).acces;
