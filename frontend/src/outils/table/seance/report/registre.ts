// What the report brings to the shell of the game screen: one panel and its key in the bar. It is the GM's, on an open session
// as on a closed one.
import { ClipboardCheck } from 'lucide-react';

import type { PanneauSeance } from '../coquille/registre';

/** The panel of the report, for `SOCLE_COQUILLE`. */
export const PANNEAUX_REPORT: readonly PanneauSeance[] = [
  { cle: 'report', charger: () => import('./panneau'), touche: { nom: 'Report sur les fiches', icone: ClipboardCheck }, auMj: true },
];
