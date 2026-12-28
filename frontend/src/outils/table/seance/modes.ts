import { CirclePlay, Pencil } from 'lucide-react';

import type { ModeOutil } from '../../../cadre/modes';

/** The address of the list of sessions, served by the generic screen of a tool (`ecrans/outil.tsx`). */
export const CHEMIN_SEANCES = '/univers/:id/outils/table/seance';
/** The address of one session in preparation, served by the generic screen with a target (`ecrans/outil-cible.tsx`). `:cible` is the key of the session. */
export const CHEMIN_SEANCE_PREPARER = '/univers/:id/outils/table/seance/:cible';
/** The address of one session in play (`ecrans/seance-jeu.tsx`, a surface). */
export const CHEMIN_SEANCE_JEU = '/univers/:id/outils/table/seance/:cible/jeu';
/** The address of the players' screen of one session (`ecrans/seance-affichage.tsx`, outside the frame). */
export const CHEMIN_SEANCE_AFFICHAGE = '/univers/:id/outils/table/seance/:cible/affichage';
/**
 * The address of the home of the app (`ecrans/seance-accueil.tsx`, outside the frame): the sessions the device holds. It names
 * no universe: the device may hold sessions of several. Outside the app it answers « Page introuvable. ».
 */
export const CHEMIN_ACCUEIL_APP = '/table';

/**
 * The two modes of a session of play (AD-surfaces-3, on the model of `outils/battlemap/modes.ts`): « Préparer » (the page of
 * the session, a GM outside Player mode and nobody else) and « Jouer » (the game screen). Both addresses name the session by
 * the same parameter, `:cible`: the frame fills the address of one mode from the params of the other.
 *
 * The tabs of the game screen are NOT modes: they are the state of one screen, kept in `?onglet=`.
 */
export const MODES_SEANCE: ModeOutil[] = [
  { cle: 'preparer', libelle: 'Préparer', icone: Pencil, chemin: CHEMIN_SEANCE_PREPARER, role: 'mj', horsModeJoueur: true },
  { cle: 'jouer', libelle: 'Jouer', icone: CirclePlay, chemin: CHEMIN_SEANCE_JEU },
];
