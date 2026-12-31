// What the notes bring to the shell of the game screen: the tab « Notes », the scene of the bar, and three panels, none of
// which has a key in the bar (the scene of the bar and the notes open them). All of it is the GM's.
import type { CoquilleOutil } from '../coquille/registre';

export const COQUILLE_NOTES = {
  parties: [{ onglet: 'notes', charger: () => import('./notes') }],
  panneaux: [
    { cle: 'notes-scenes', charger: () => import('./panneau-scenes'), auMj: true },
    { cle: 'notes-texte', charger: () => import('./panneau-texte'), auMj: true },
    { cle: 'notes-jet', charger: () => import('./panneau-jet'), auMj: true },
  ],
  scene: () => import('./scene-barre'),
} satisfies CoquilleOutil;
