// What the column brings to the shell of the game screen: itself, and the panels its blocks open. None of them has a key in
// the bar. All of it is the GM's: while the tablet is shown to the players none opens.
import type { CoquilleOutil } from '../coquille/registre';

/** The key of the panel of the pictures: what « Images » of the first block opens (`BlocEcranJoueurs`, `panneauImages`). */
export const PANNEAU_IMAGES = 'regie-images';

/** The key of the question « Clore la séance » of the menu « … » asks before it closes. */
export const PANNEAU_CLORE = 'regie-clore';

export const COQUILLE_REGIE = {
  panneaux: [
    { cle: PANNEAU_IMAGES, charger: () => import('./panneau-images'), auMj: true },
    { cle: PANNEAU_CLORE, charger: () => import('./panneau-clore'), auMj: true },
    // The keys below are written out: `PANNEAU_SONS`, `PANNEAU_VOLUME` (`bloc-sons.tsx`), `PANNEAU_ENCHAINER` (`bloc-suite.tsx`).
    { cle: 'regie-sons', charger: () => import('./panneau-sons'), auMj: true },
    { cle: 'regie-volume', charger: () => import('./panneau-volume'), auMj: true },
    { cle: 'regie-enchainer', charger: () => import('./panneau-enchainer'), auMj: true },
  ],
  regie: () => import('../coquille/regie'),
} satisfies CoquilleOutil;
