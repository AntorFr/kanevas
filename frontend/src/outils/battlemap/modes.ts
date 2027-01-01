import { CirclePlay, Pencil } from 'lucide-react';

import type { ModeOutil } from '../../cadre/modes';

/**
 * The two modes of the battle map (AD-surfaces-3): « Préparer » (E-28, the GM's editor, absent in Player mode) and « Jouer » (E-29).
 * Both screens declare this one list; the frame draws the control from the ones open to the reader.
 */
export const MODES_BATTLEMAP: ModeOutil[] = [
  { cle: 'preparer', libelle: 'Préparer', icone: Pencil, chemin: '/univers/:id/outils/battlemap/cartes/:cid', role: 'mj', horsModeJoueur: true },
  { cle: 'jouer', libelle: 'Jouer', icone: CirclePlay, chemin: '/univers/:id/outils/battlemap/cartes/:cid/jeu' },
];
