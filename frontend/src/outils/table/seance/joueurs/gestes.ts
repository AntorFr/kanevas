// The gestures of the GM on the players' screen: each is ONE command of the thread, and each has its reverse in the same place (lay and
// take off, one more and one less, hide everything and put it back).
import { useCallback, useEffect, useRef, useState } from 'react';
import type { z } from 'zod';

import type { schemasCommandesFil } from '../../../../../../src/outils/table/seance/types-fil';
import { useEcritureOuverte, useSeance } from '../donnees/contexte';
import { commandeFil, direEchec, refusDeClose, vautEncore, type NomCommandeFil } from '../gestes';

type NomCommande = NomCommandeFil;
export { commandeFil, direEchec };

export interface GestesEcran {
  /** Whether a gesture can be made now: a key is off otherwise. */
  ouvert: boolean;
  /** What kept the last gesture from being made, `null` when it was made. */
  echec: string | null;
  faire<N extends NomCommande>(nom: N, donnees: z.input<(typeof schemasCommandesFil)[N]>): Promise<boolean>;
}

/** The gestures on the open session, for one part of the screen. */
export function useGestesEcran(): GestesEcran {
  const { acces, seance } = useSeance();
  const ouvert = useEcritureOuverte();
  const [avis, setAvis] = useState<{ phrase: string; close?: true } | null>(null);
  const la = useRef(true);
  useEffect(() => {
    la.current = true;
    return () => { la.current = false; };
  }, []);
  const faire: GestesEcran['faire'] = useCallback(async (nom, donnees) => {
    try {
      await acces.commander([commandeFil(nom, donnees)]);
      if (la.current) setAvis(null);
      return true;
    } catch (e) {
      if (la.current) setAvis({ phrase: direEchec(e), ...refusDeClose(e) });
      return false;
    }
  }, [acces]);
  return { ouvert, echec: avis && vautEncore(avis, seance.entete.statut) ? avis.phrase : null, faire };
}
