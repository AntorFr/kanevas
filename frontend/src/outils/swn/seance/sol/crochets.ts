// What every piece of this part reads: the world of the session, one fight of it, and its commands.
import { useMemo } from 'react';

import type { EtatSol } from '../../../../../../src/outils/swn/seance/sol';
import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import { useCoquille } from '../../../table/seance/coquille/etat';
import { useSeance } from '../../../table/seance/donnees/contexte';
import { ouvrirPersonne } from '../entites/memoire';
import { useMonde } from '../entites/monde';
import { surSol, useGestesSol, type Gestes } from './gestes';
import { combattantDe, etatSol, lectureDe, type Combattant, type LectureSol, type Profils } from './lecture';
import { useMemoire, type PanneauOuvert } from './memoire';
import { useProfils } from './profils';
import { tousDansLOrdre } from '../../../../../../src/outils/swn/seance/sol';
import type { Monde } from '../entites/lecture';

/** The key of the one panel of this part, as the shell knows it. */
export const CLE_PANNEAU_SOL = 'combat-sol';

export interface CombatOuvert extends Gestes {
  episode: string;
  titre: string;
  monde: Monde;
  profils: Profils;
  l: LectureSol;
  etat: EtatSol;
  /** Everyone who is there, in the order of the fight. */
  tous: Combattant[];
  /** A command of this fight. */
  sur: (nom: string, donnees?: Record<string, unknown>, plus?: Partial<Pick<CommandeEnvoyee, 'pour' | 'remplace'>>) => CommandeEnvoyee;
  /** A gesture can be made now. */
  ouvert: boolean;
}

/** One fight of the session as this screen draws it, `null` when it is not one, or its document is not read. */
export function useCombat(episode: string | null): CombatOuvert | null {
  const monde = useMonde();
  const { profils } = useProfils();
  const gestes = useGestesSol();
  return useMemo(() => {
    const etat = episode === null ? null : etatSol(monde, episode);
    const e = episode === null ? undefined : monde.fil.episodes[episode];
    if (episode === null || !etat || !e) return null;
    const l = lectureDe(monde, profils);
    return {
      ...gestes, episode, titre: e.titre, monde, profils, l, etat, tous: tousDansLOrdre(l, etat).map((c) => combattantDe(monde, l, etat, c)),
      sur: (nom, donnees, plus) => surSol(episode, nom, donnees, plus),
    };
  }, [monde, profils, gestes, episode]);
}

/** Opens the panel of this part on something. */
export function usePanneauSol(): (p: PanneauOuvert) => void {
  const { ouvrir } = useCoquille();
  const { tenue } = useMemoire();
  return (panneau) => { tenue.changer({ panneau }); ouvrir(CLE_PANNEAU_SOL); };
}
/** Shows the whole sheet of someone, in the part of the characters. */
export function useVersLaFiche(): (cle: string) => void {
  const { acces } = useSeance();
  const { allerA, fermer } = useCoquille();
  return (cle) => { ouvrirPersonne(acces, cle); fermer(); allerA('personnages'); };
}
