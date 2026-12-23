import type React from 'react';
import './jeux.css';

export type EtatPoint = 'plein' | 'demi' | 'vide';

/**
 * A row of points (Effort, charges of an object): one 44 px button per point, drawing a 20 px disc — full (filled),
 * half (left half filled) or empty (outline). The shape carries the state, never the colour. Each button's name says
 * the point and its state (« Point d'Effort 2 : engagé pour la scène »); `nom(i, etat)` gives it. Not `.jeton` (the
 * relation-target pill), not `--table` (the audience « joueurs »).
 */
export function JetonsPoints({
  etiquette,
  points,
  nom,
  onPoint,
  desactive,
  famille,
}: {
  /** The block's label (`role="group"`). */
  etiquette: string;
  points: readonly EtatPoint[];
  /** Accessible name of point `rang` (1-based) in state `etat`. */
  nom: (rang: number, etat: EtatPoint) => string;
  onPoint?: (rang: number, etat: EtatPoint) => void;
  desactive?: boolean;
  /** The block's family (`attr`, `sante`, `comp`, `combat`, `psy`, `objet`, `ident`): the points take its `--pj-<famille>` colour, the shape still carrying the state. */
  famille?: 'attr' | 'sante' | 'comp' | 'combat' | 'psy' | 'objet' | 'ident';
}) {
  return (
    <div className="jetons-points" role="group" aria-label={etiquette} style={famille ? ({ '--jeton-couleur': `var(--pj-${famille})` } as React.CSSProperties) : undefined}>
      {points.map((etat, i) => (
        <button
          key={i}
          type="button"
          className="jeton-point"
          data-etat={etat}
          aria-label={nom(i + 1, etat)}
          disabled={desactive}
          onClick={() => onPoint?.(i + 1, etat)}
        >
          <span className="jeton-point-disque" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
