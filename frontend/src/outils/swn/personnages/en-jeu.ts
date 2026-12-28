import { createContext, type ReactNode } from 'react';

import type { Arme, Competence, Objet } from './types';

/**
 * What the page of play adds to the tabs of the sheet: the rolls by name and the controls of the state of play. The tabs
 * only know this shape, so the read-only sheet (E-24) depends on neither the rolls nor the controls; with no provider,
 * or once a write is refused, every value reads as text.
 */
export interface EnJeu {
  /** Absent when no roll can be made. */
  jets?: {
    ouvrir: (c: Competence) => void;
    arme: (a: Arme) => void;
    sauvegarde: (cle: string) => void;
    initiative: () => void;
  };
  sante: ReactNode;
  effort: ReactNode;
  charges: (o: Objet) => ReactNode;
}

export const ContexteEnJeu = createContext<EnJeu | null>(null);
