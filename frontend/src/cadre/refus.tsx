import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * A refusal page (« Page introuvable. », the generic tool error) is always drawn in the documents frame, whatever the screen declares
 * (docs/ecrans.md, « States »): the frame offers `signaler`, the refusal calls it. No provider (a screen alone, a test): nothing happens.
 */
/** The kind a refusal says of itself: only « Page introuvable. » can be replayed (`RetenirIntrouvable`). */
type Sorte = 'introuvable' | undefined;

const Contexte = createContext<((sorte?: Sorte) => void) | null>(null);

export function FournisseurRefus({ signaler, children }: { signaler: (sorte?: Sorte) => void; children: ReactNode }) {
  return <Contexte.Provider value={signaler}>{children}</Contexte.Provider>;
}

/** Called by a page of refusal: the frame falls back to the documents one for this address. */
export function useSignalerRefus(sorte?: Sorte): void {
  const signaler = useContext(Contexte);
  useEffect(() => signaler?.(sorte), [signaler, sorte]);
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

/** The address whose screen last said « Page introuvable. ». */
let introuvable: string | null = null;

/** The Mode toggle reads everything again: nothing said before it is replayed. */
export function oublierIntrouvable(): void {
  introuvable = null;
}

/** Under it, a « Page introuvable. » is remembered for `adresse`, for the screen remounted under the documents frame. */
export function RetenirIntrouvable({ adresse, children }: { adresse: string; children: ReactNode }) {
  const cadre = useContext(Contexte);
  const ici = useRef(adresse);
  ici.current = adresse;
  const signaler = useCallback((sorte?: Sorte) => {
    if (sorte === 'introuvable') introuvable = ici.current;
    cadre?.(sorte);
  }, [cadre]);
  return <Contexte.Provider value={cadre && signaler}>{children}</Contexte.Provider>;
}

/**
 * True for the screen mounted by the swap of frames its own « Page introuvable. » asked for: it says it again at once, without reading
 * anything anew (no « Chargement… » after the refusal). Another address, or the Mode toggle, reads again.
 */
export function useIntrouvableRetenu(adresse: string): boolean {
  const [retenue] = useState(() => (changementDeCadre.en && introuvable === adresse ? adresse : null));
  return retenue === adresse;
}
