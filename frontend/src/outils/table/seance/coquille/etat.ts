// The state of the shell of the game screen, as the parts, the panels, the scene of the bar and the column read it.
// It is state of the SCREEN, on this device: nothing of it is written in the session.
import { createContext, useContext, useEffect, useRef, type RefObject } from 'react';

import type { CleOnglet } from './onglets';

export interface EtatCoquille {
  /** The tab shown. */
  onglet: CleOnglet;
  /** The tabs this session shows, in the order of the bar. */
  onglets: readonly CleOnglet[];
  /** Shows a tab: it rides in the address (`?onglet=`), written with `replace`. A tab the session does not show is ignored. */
  allerA(onglet: CleOnglet): void;
  /** The key of the panel open over the centre, `null` when none is. One at a time. */
  panneau: string | null;
  /** Opens a panel of the registry by its key, in place of the one that was open. An unknown key is ignored. */
  ouvrir(cle: string): void;
  /** Closes the open panel. */
  fermer(): void;
  /**
   * The tablet can be shown to the players: what is the GM's is NOT RENDERED (never rendered then hidden). It is not the
   * « Mode Joueur » of the frame, which asks the server for the view of a player: here the reader stays the GM.
   */
  montrable: boolean;
  /** Turns it on or off. Turning it on closes the open panel. The bar has the key of both ways; the column may offer the way back too. */
  rendreMontrable(montrable: boolean): void;
}

export const ContexteCoquille = createContext<EtatCoquille | null>(null);

/** The state of the shell. For what the shell mounts (a part, a panel, the scene of the bar, the column): anywhere else it throws. */
export function useCoquille(): EtatCoquille {
  const etat = useContext(ContexteCoquille);
  if (!etat) throw new Error('useCoquille: outside the shell of the game screen.');
  return etat;
}

/** What the part shown keeps for « Retour à la séance »: keys only (`EtatVue.selection`). The shell holds it, one part at a time writes it. */
export interface SelectionDeVue {
  /** How the part shown says what is open in it; `null` when it says nothing. */
  lire: RefObject<(() => readonly string[]) | null>;
  /** What was open when the screen was left, until the part takes it; `null` otherwise. */
  rendue: readonly string[] | null;
  prendre(): void;
}
export const ContexteSelection = createContext<SelectionDeVue | null>(null);

/**
 * A part that opens something of its own (the sheet of a person) says which, so that coming back from a page of the site opens it
 * again: what a part remembers goes with the access, which is made anew. `appliquer` drops a key it no longer knows. Outside the
 * shell it does nothing.
 */
export function useSelectionDeVue(lire: () => readonly string[], appliquer: (cles: readonly string[]) => void): void {
  const selection = useContext(ContexteSelection);
  const part = useRef({ lire, appliquer });
  part.current = { lire, appliquer };
  const place = selection?.lire;
  useEffect(() => {
    if (!place) return;
    const f = () => part.current.lire();
    place.current = f;
    return () => { if (place.current === f) place.current = null; };
  }, [place]);
  const rendue = selection?.rendue ?? null;
  const prendre = selection?.prendre;
  useEffect(() => {
    if (rendue === null || !prendre) return;
    part.current.appliquer(rendue);
    prendre();
  }, [rendue, prendre]);
}
