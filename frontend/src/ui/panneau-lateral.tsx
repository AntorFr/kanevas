import { X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Side panel (charte, « Panneau latéral », promoted from the file panel of E-19): a named `aside` with an icon label and a
 * « Fermer » button; a full-screen sheet on a phone. Escape closes (unless `echap` is false, a dialog being open above it)
 * and the focus goes back to what opened it.
 */
export function PanneauLateral({
  nom,
  libelle,
  icone: Icone,
  onFermer,
  echap = true,
  classe,
  ancre = false,
  garderFocus = false,
  enLigne,
  flottant,
  retour,
  children,
}: {
  /** Accessible name of the `aside`. */
  nom: string;
  libelle: string;
  icone: LucideIcon;
  onFermer: () => void;
  echap?: boolean;
  /** An extra class of the `aside` (the screen's own hook, `med-panneau` for E-19). */
  classe?: string;
  /** « Anchored to a container »: absolute over the map (the container is `position: relative`), `min(360px, 40vw)`, a bottom sheet on a phone. */
  ancre?: boolean;
  /** The focus stays where it was when the panel opens (the map's keys keep working: Escape reaches the panel through the map). */
  garderFocus?: boolean;
  /** In the flow (right column of a grid, under the table on a phone) instead of fixed over the page. */
  enLigne?: boolean;
  /** « Flottant » (surface frame): 300 px, 12 px from the edges, a bottom sheet below 760 px; its place is the frame's panels layer (cadre/surface.css). */
  flottant?: boolean;
  /** Where the focus goes back on closing, when it is not what had it at the opening (a row that changed meanwhile). */
  retour?: () => HTMLElement | null;
  children: ReactNode;
}) {
  const ouvrant = useRef<HTMLElement | null>(null);
  const racine = useRef<HTMLElement>(null);
  if (ouvrant.current === null && typeof document !== 'undefined') ouvrant.current = document.activeElement as HTMLElement | null;
  useEffect(() => {
    // Focus enters the panel so that Escape reaches it; a field already focused inside keeps it.
    if (!garderFocus && racine.current && !racine.current.contains(document.activeElement)) racine.current.focus({ preventScroll: true });
    const o = ouvrant.current;
    return () => {
      queueMicrotask(() => {
        const cible = retour?.() ?? o;
        if (cible?.isConnected) cible.focus();
      });
    };
  }, []);
  return (
    <aside ref={racine} tabIndex={-1} className={`panneau-lateral${ancre ? ' ancre' : ''}${enLigne ? ' en-ligne' : ''}${flottant ? ' flottant' : ''}${classe ? ` ${classe}` : ''}`} aria-label={nom} onKeyDown={(e) => {
        // A dialog opened from the panel (even mounted elsewhere) takes the Escape: it closes alone, the panel stays.
        const dansBoite = e.target instanceof Element && e.target.closest('[role="dialog"], [role="alertdialog"]') !== null;
        if (e.key === 'Escape' && echap && !dansBoite) onFermer();
      }}>
      <div className="panneau-lateral-tete">
        <span className="panneau-lateral-libelle"><Icone size={14} strokeWidth={1.75} aria-hidden="true" />{libelle}</span>
        <button type="button" className="bouton-icone" aria-label="Fermer" title="Fermer" onClick={onFermer}>
          <X size={14} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      {children}
    </aside>
  );
}
