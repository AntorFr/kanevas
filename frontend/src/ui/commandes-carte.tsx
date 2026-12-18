import { Crosshair, Maximize, Minimize, Minus, Plus, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

/**
 * An icon button of the column. Not `BoutonIcone`: that one reads the connection through a store with no server snapshot,
 * and these controls never write (no « ecrit »), so the column renders without a browser (`renderToStaticMarkup`).
 */
function Commande({ etiquette, icone: Icone, inactif, appuye, onClick }: {
  etiquette: string;
  icone: LucideIcon;
  inactif?: boolean;
  appuye?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="bouton-icone"
      aria-label={etiquette}
      title={etiquette}
      aria-pressed={appuye}
      aria-disabled={inactif || undefined}
      onClick={(e) => (inactif ? e.preventDefault() : onClick())}
    >
      <Icone size={16} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

/**
 * Floating controls of a map (AD-pleinecran-2): four named places laid over the map, absolute inside its container.
 * The frame lets the pointer through; only the controls catch it. A place left empty draws nothing. Stateless: the
 * screen owns the zoom and the full-screen state and hands them in.
 */
export type PlacesCommandes = {
  hautGauche?: ReactNode;
  hautDroite?: ReactNode;
  basGauche?: ReactNode;
  bas?: ReactNode;
};

const PLACES: ReadonlyArray<keyof PlacesCommandes> = ['hautGauche', 'hautDroite', 'basGauche', 'bas'];
const CLASSE: Record<keyof PlacesCommandes, string> = {
  hautGauche: 'cc-haut-gauche',
  hautDroite: 'cc-haut-droite',
  basGauche: 'cc-bas-gauche',
  bas: 'cc-bas',
};

/** A named group of controls inside a place (`role="toolbar"`): « Modes », « Outils de la carte », « Trajet » (AD-modes-2). */
export function GroupeCommandes({ nom, children, className }: { nom: string; children: ReactNode; className?: string }) {
  return <div role="toolbar" aria-label={nom} className={`cc-groupe${className ? ` ${className}` : ''}`}>{children}</div>;
}

export function CommandesCarte(places: PlacesCommandes) {
  const hautGauche = useRef<HTMLDivElement>(null);
  // The bottom of the top-left place, as `--cc-haut` on the map's container: a floating panel starts under the toolbar
  // however many rows it wraps to, as the reference's panel does (`carte-allure`). Without ResizeObserver, nothing is set.
  useEffect(() => {
    const place = hautGauche.current;
    const conteneur = place?.parentElement?.parentElement;
    if (!place || !conteneur || typeof ResizeObserver === 'undefined') return;
    const poser = () => conteneur.style.setProperty('--cc-haut', `${place.offsetTop + place.offsetHeight}px`);
    const o = new ResizeObserver(poser);
    o.observe(place);
    poser();
    return () => { o.disconnect(); conteneur.style.removeProperty('--cc-haut'); };
  }, [places.hautGauche === undefined]);
  return (
    <div className="commandes-carte">
      {PLACES.map((p) => {
        const contenu = places[p];
        if (contenu === undefined || contenu === null || contenu === false) return null;
        return <div key={p} ref={p === 'hautGauche' ? hautGauche : undefined} className={`cc-place ${CLASSE[p]}`}>{contenu}</div>;
      })}
    </div>
  );
}

/** The single zoom column of both maps: « + », « − », « Recentrer », « Plein écran ». */
export function ColonneZoom({
  zoom,
  zoomMin,
  zoomMax,
  pleinEcran,
  sansPleinEcran = false,
  sansZoom = false,
  onZoomAvant,
  onZoomArriere,
  onRecentrer,
  onPleinEcran,
}: {
  zoom: number;
  zoomMin: number;
  zoomMax: number;
  pleinEcran: boolean;
  /** The map failed in the page: the button is absent (in full screen it stays, so the reader can leave). */
  sansPleinEcran?: boolean;
  /** Nothing to zoom over (loading, empty map): « + », « − » and « Recentrer » are disabled. */
  sansZoom?: boolean;
  onZoomAvant: () => void;
  onZoomArriere: () => void;
  onRecentrer: () => void;
  onPleinEcran: () => void;
}) {
  return (
    <div className="cc-colonne" role="group" aria-label="Zoom de la carte">
      <Commande etiquette="Zoom avant" icone={Plus} inactif={sansZoom || zoom >= zoomMax} onClick={onZoomAvant} />
      <Commande etiquette="Zoom arrière" icone={Minus} inactif={sansZoom || zoom <= zoomMin} onClick={onZoomArriere} />
      <Commande etiquette="Recentrer" icone={Crosshair} inactif={sansZoom} onClick={onRecentrer} />
      {!sansPleinEcran && <Commande etiquette={pleinEcran ? 'Quitter le plein écran' : 'Plein écran'} icone={pleinEcran ? Minimize : Maximize} appuye={pleinEcran} onClick={onPleinEcran} />}
    </div>
  );
}
