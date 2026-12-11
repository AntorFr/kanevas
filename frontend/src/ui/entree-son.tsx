import { Play, Square } from 'lucide-react';

import './entree-son.css';
import type { Mode } from '../sons/regles';

/**
 * Sound entry of a table (charte, « Entrée de son »): a toggle button holding its label, then the playing mode and « boucle » (inside it, so the mode reads as the button's), the GM's
 * note under it as text. `actif` is « on »: it stays so until the end of the fade-out. Identity is the sound, so two entries
 * of the same sound are pressed together (the caller computes `actif` from the player).
 */
export function EntreeSon({
  libelle,
  mode,
  boucle,
  consigne,
  actif,
  occupe,
  echec,
  onClick,
}: {
  libelle: string;
  mode: Mode;
  boucle: boolean;
  consigne: string;
  actif: boolean;
  /** « Démarrage… » while the sound has not been heard yet. */
  occupe?: boolean;
  /** « Fichier introuvable » beside the button, which keeps its play icon. */
  echec?: boolean;
  onClick: () => void;
}) {
  const Icone = actif ? Square : Play;
  return (
    <div className="entree-son">
      <div className="entree-son-ligne">
        <button
          type="button"
          className="entree-son-bouton"
          aria-label={libelle}
          aria-pressed={actif}
          aria-busy={occupe ? true : undefined}
          onClick={onClick}
        >
          <Icone size={14} strokeWidth={1.75} aria-hidden="true" />
          <span className="entree-son-libelle">{libelle}</span>
          <small className="entree-son-mode">
            {mode}
            {boucle ? ' · boucle' : ''}
          </small>
        </button>
        {occupe && (
          <small className="entree-son-etat" role="status">
            Démarrage…
          </small>
        )}
        {echec && !occupe && (
          <small className="entree-son-echec" role="status">
            Fichier introuvable
          </small>
        )}
      </div>
      {consigne !== '' && <p className="entree-son-consigne">{consigne}</p>}
    </div>
  );
}
