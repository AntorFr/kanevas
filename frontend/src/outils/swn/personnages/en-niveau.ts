import { createContext, type ReactNode } from 'react';

import type { Competence, OptionTechnique } from './types';

/**
 * What the level-up banner adds to the tabs of the sheet while it is open (« the gestures of a level live with the banner »): the
 * tabs only know this shape, so the read-only sheet (E-24) depends on none of it; with no provider the sheet reads as in play.
 */
export interface EnNiveau {
  attribut: (id: string) => { sous: ReactNode; nouveau: boolean };
  competence: (cle: string) => { action: ReactNode; nouveau: boolean; neuf: boolean; cout: string | null };
  /** Skills offered that the sheet does not list (a psychic discipline not learnt). */
  ajoutees: Competence[];
  technique: (id: string) => { action: ReactNode; nouveau: boolean };
  /** Techniques offered that the sheet does not hold. */
  techniques: OptionTechnique[];
  sante: ReactNode;
}

export const ContexteEnNiveau = createContext<EnNiveau | null>(null);
