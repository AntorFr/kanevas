import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { PanneauAnnexe, type Reference } from './PanneauAnnexe';
import { useQuitterSurface } from './retour';
import { useSurface } from './surface';

export interface Annexe {
  /** Opens a sheet in E-43 (replacing the one shown; its stack starts again). `retourFocus` gets the focus back on closing. */
  ouvrir: (fid: Reference, retourFocus?: HTMLElement) => void;
  fermer: () => void;
}

const Contexte = createContext<Annexe | null>(null);

/** The annex of the surface frame, or `null` outside one (AD-annexe-1). */
export const useAnnexe = (): Annexe | null => useContext(Contexte);

interface Ouverte {
  fid: Reference;
  /** A new opening gives the panel a new life (its stack, its focus). */
  n: number;
  retour?: HTMLElement;
}

/**
 * One annex per surface frame (AD-annexe-1): it holds the open sheet and draws `PanneauAnnexe` in the frame's panels layer, above
 * the tool's own panels. Mounted by `CadreSurface`, inside the surface context.
 */
export function AnnexeFournisseur({ universRef, universRefs, joueur, racine, children }: {
  universRef: Reference;
  universRefs: Reference[];
  joueur: boolean;
  /** The frame's root: where the focus goes back when nothing else is asked. */
  racine: React.RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const surface = useSurface();
  const { quitterSurface, ouvrirFiche } = useQuitterSurface();
  const [ouverte, setOuverte] = useState<Ouverte | null>(null);
  const compte = useRef(0);
  const retour = useRef<HTMLElement | undefined>(undefined);
  retour.current = ouverte?.retour;

  const fermer = useCallback(() => {
    const cible = retour.current;
    setOuverte(null);
    queueMicrotask(() => {
      if (cible?.isConnected) return cible.focus();
      const surfaceEl = racine.current?.querySelector<HTMLElement>('.surface');
      if (surfaceEl) {
        if (!surfaceEl.hasAttribute('tabindex')) surfaceEl.setAttribute('tabindex', '-1');
        surfaceEl.focus({ preventScroll: true });
      }
    });
  }, [racine]);
  const ouvrir = useCallback((fid: Reference, retourFocus?: HTMLElement) => {
    compte.current += 1;
    setOuverte({ fid, n: compte.current, retour: retourFocus });
  }, []);
  const valeur = useMemo(() => ({ ouvrir, fermer }), [ouvrir, fermer]);

  const noeud = surface?.noeuds.panneaux;
  return (
    <Contexte.Provider value={valeur}>
      {children}
      {ouverte && noeud &&
        createPortal(
          <PanneauAnnexe
            key={ouverte.n}
            fid={ouverte.fid}
            universRef={universRef}
            universRefs={universRefs}
            joueur={joueur}
            onFermer={fermer}
            onOuvrirFiche={(fid) => ouvrirFiche(fid, { depuis: String(universRef) })}
            onQuitter={quitterSurface}
          />,
          noeud,
        )}
    </Contexte.Provider>
  );
}
