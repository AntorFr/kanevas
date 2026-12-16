import { createContext, useContext, useEffect, type ReactNode } from 'react';

/**
 * A refusal page (« Page introuvable. », the generic tool error) is always drawn in the documents frame, whatever the screen declares
 * (docs/ecrans.md, « States »): the frame offers `signaler`, the refusal calls it. No provider (a screen alone, a test): nothing happens.
 */
const Contexte = createContext<(() => void) | null>(null);

export function FournisseurRefus({ signaler, children }: { signaler: () => void; children: ReactNode }) {
  return <Contexte.Provider value={signaler}>{children}</Contexte.Provider>;
}

/** Called by a page of refusal: the frame falls back to the documents one for this address. */
export function useSignalerRefus(): void {
  const signaler = useContext(Contexte);
  useEffect(() => signaler?.(), [signaler]);
}

/** The same, as an element, for a screen that decides a refusal among its states. */
export function Refus(): null {
  useSignalerRefus();
  return null;
}

/**
 * True while the frame swaps from the surface to the documents one because of a refusal: the screen is remounted under the other frame
 * and must keep the GM's Mode (a battle map refused in Player mode is read with the toggle still on « Mode Joueur », docs/ecrans.md).
 * Set by the frame when it moves, cleared by it once the new frame is committed.
 */
export const changementDeCadre = { en: false };
