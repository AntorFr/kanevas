// Where the two maps read what they draw: the server, or what a caller hands over (the map of a session, read from the package the
// device holds). `null`, the default, is the server: nothing changes for the screens of the tool. A map with a source is read only:
// a source has no writing, and what its caller mounts gives the GM no right to write (`FournisseurEdition` without `peutEcrire`).
import { createContext, useContext } from 'react';

import type { SortieSysteme, VueBlocs } from './types';

export interface SourceCarte {
  /** The rectangle of blocks, both ends included: the answer of `…/blocs?de=…&a=…`. A rejection is a failed read. */
  blocs: (de: { bx: number; by: number }, a: { bx: number; by: number }) => Promise<VueBlocs>;
  /** The jump points of a system: the answer of `…/interieur/:q/:r/sorties`. */
  sorties: (q: number, r: number) => Promise<SortieSysteme[]>;
}

/** Keep one value for one reading: a new one is a new source, and the map reads it again. */
export const ContexteSourceCarte = createContext<SourceCarte | null>(null);

export const useSourceCarte = (): SourceCarte | null => useContext(ContexteSourceCarte);
