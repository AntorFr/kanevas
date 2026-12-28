// The gestures of the GM on the players' screen: each is ONE command of the thread, and each has its reverse in the same place (lay and
// take off, one more and one less, hide everything and put it back).
import { useCallback, useEffect, useRef, useState } from 'react';
import type { z } from 'zod';

import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import type { schemasCommandesFil } from '../../../../../../src/outils/table/seance/types-fil';
import { useEcritureOuverte, useSeance } from '../donnees/contexte';
import { estErreurAcces } from '../donnees/port';

type NomCommande = keyof typeof schemasCommandesFil;
/** A command of the thread, its data held to the schema of the core. */
export const commandeFil = <N extends NomCommande>(nom: N, donnees: z.input<(typeof schemasCommandesFil)[N]>): CommandeEnvoyee => ({ sorte: `table/fil:${nom}`, forme: 1, donnees: donnees as Record<string, unknown> });

/** Why a gesture was not made, for the GM. Nothing was written, whatever the reason. */
export function direEchec(e: unknown): string {
  switch (estErreurAcces(e) ? e.code : 'indisponible') {
    case 'refuse': return (estErreurAcces(e) && e.refus?.raison) || 'Ce geste est refusé.';
    case 'seance_perimee': return 'La séance a changé entre-temps : recommence.';
    case 'seance_emportee': return 'La séance est emportée sur un appareil : elle ne se joue plus ici.';
    case 'partie_verrouillee': return 'La partie est rendue au site : cet appareil ne l’écrit plus.';
    case 'introuvable': return 'La séance n’existe plus.';
    case 'invalide': return 'Ce geste ne s’écrit pas : la préparation est à revoir.';
    default: return 'Pas de réponse : rien n’est écrit. Recommence.';
  }
}

export interface GestesEcran {
  /** Whether a gesture can be made now: a key is off otherwise. */
  ouvert: boolean;
  /** What kept the last gesture from being made, `null` when it was made. */
  echec: string | null;
  faire<N extends NomCommande>(nom: N, donnees: z.input<(typeof schemasCommandesFil)[N]>): Promise<boolean>;
}

/** The gestures on the open session, for one part of the screen. */
export function useGestesEcran(): GestesEcran {
  const { acces } = useSeance();
  const ouvert = useEcritureOuverte();
  const [echec, setEchec] = useState<string | null>(null);
  const la = useRef(true);
  useEffect(() => {
    la.current = true;
    return () => { la.current = false; };
  }, []);
  const faire: GestesEcran['faire'] = useCallback(async (nom, donnees) => {
    try {
      await acces.commander([commandeFil(nom, donnees)]);
      if (la.current) setEchec(null);
      return true;
    } catch (e) {
      if (la.current) setEchec(direEchec(e));
      return false;
    }
  }, [acces]);
  return { ouvert, echec, faire };
}
