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
