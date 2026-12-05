import { Maximize, Minimize, Minus, Plus, Crosshair } from 'lucide-react';
import type { ReactNode } from 'react';
import { BoutonIcone } from './composants';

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

export function CommandesCarte(places: PlacesCommandes) {
  return (
    <div className="commandes-carte">
      {PLACES.map((p) => {
        const contenu = places[p];
        if (contenu === undefined || contenu === null || contenu === false) return null;
        return <div key={p} className={`cc-place ${CLASSE[p]}`}>{contenu}</div>;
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
  onZoomAvant,
  onZoomArriere,
  onRecentrer,
  onPleinEcran,
}: {
  zoom: number;
  zoomMin: number;
  zoomMax: number;
  pleinEcran: boolean;
  onZoomAvant: () => void;
  onZoomArriere: () => void;
  onRecentrer: () => void;
  onPleinEcran: () => void;
}) {
  return (
    <div className="cc-colonne" role="group" aria-label="Zoom de la carte">
      <BoutonIcone etiquette="Zoom avant" icone={Plus} disabled={zoom >= zoomMax} onClick={onZoomAvant} />
      <BoutonIcone etiquette="Zoom arrière" icone={Minus} disabled={zoom <= zoomMin} onClick={onZoomArriere} />
      <BoutonIcone etiquette="Recentrer" icone={Crosshair} onClick={onRecentrer} />
      <BoutonIcone
        etiquette={pleinEcran ? 'Quitter le plein écran' : 'Plein écran'}
        icone={pleinEcran ? Minimize : Maximize}
        aria-pressed={pleinEcran}
        onClick={onPleinEcran}
      />
    </div>
  );
}
