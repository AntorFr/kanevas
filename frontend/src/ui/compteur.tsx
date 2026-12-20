import { Minus, Plus } from 'lucide-react';

import { Bouton } from './composants';
import './compteur.css';

/**
 * Whole-number stepper (E-45 hit points and strain, the quantity of a ship's line): « − », the value, « + », bounded by
 * `minimum` and `maximum` (a bound reached greys its button), an optional « sur N », and the refusal line under it.
 * The buttons are 44 px on a coarse pointer. Extracted from the workshop's quantity stepper (the charte: one stepper).
 */
export function Compteur({
  valeur,
  minimum,
  maximum,
  onChange,
  etiquette,
  etiquetteValeur,
  diminuer,
  augmenter,
  sur,
  refus,
  desactive,
}: {
  valeur: number;
  minimum: number;
  maximum: number;
  /** Called with the next value, already inside the bounds. */
  onChange: (valeur: number) => void;
  /** Accessible name of the group. */
  etiquette: string;
  /** Accessible name of the value (default: the group's). */
  etiquetteValeur?: string;
  diminuer: string;
  augmenter: string;
  /** « sur 24 »: the maximum recalled beside the value. */
  sur?: number;
  /** The refusal line shown under the stepper (role `alert`). */
  refus?: string;
  desactive?: boolean;
}) {
  return (
    <span className="compteur">
      <span className="vx-stepper" role="group" aria-label={etiquette}>
        <Bouton petit aria-label={diminuer} disabled={desactive || valeur <= minimum} icone={Minus} onClick={() => onChange(Math.max(minimum, valeur - 1))} />
        <output aria-label={etiquetteValeur ?? etiquette}>{valeur}</output>
        <Bouton petit aria-label={augmenter} disabled={desactive || valeur >= maximum} icone={Plus} onClick={() => onChange(Math.min(maximum, valeur + 1))} />
        {sur !== undefined && <span className="compteur-sur">sur {sur}</span>}
      </span>
      {refus && <span className="compteur-refus" role="alert">{refus}</span>}
    </span>
  );
}
