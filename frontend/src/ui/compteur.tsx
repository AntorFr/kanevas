import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';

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
  saisie,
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
  /** The value is a typed box (E-45 hit points): sent on Enter or on leaving; a text that is no whole number in the bounds goes back and says « Entre min et max. ». */
  saisie?: boolean;
}) {
  const [brut, setBrut] = useState<string | null>(null);
  const [refusSaisie, setRefusSaisie] = useState(false);
  function valider() {
    if (brut === null) return;
    const texte = brut.trim();
    setBrut(null);
    if (!/^\d{1,9}$/.test(texte) || Number(texte) < minimum || Number(texte) > maximum) return setRefusSaisie(true);
    setRefusSaisie(false);
    if (Number(texte) !== valeur) onChange(Number(texte));
  }
  return (
    <span className="compteur">
      <span className="vx-stepper" role="group" aria-label={etiquette}>
        <Bouton petit aria-label={diminuer} disabled={desactive || valeur <= minimum} icone={Minus} onClick={() => { setRefusSaisie(false); onChange(Math.max(minimum, valeur - 1)); }} />
        {saisie ? (
          <input
            className="compteur-saisie" type="text" inputMode="numeric" autoComplete="off" disabled={desactive} aria-label={etiquetteValeur ?? etiquette}
            value={brut ?? String(valeur)} onChange={(e) => setBrut(e.target.value)} onFocus={(e) => e.target.select()} onBlur={valider}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); valider(); } }}
          />
        ) : (
          <output aria-label={etiquetteValeur ?? etiquette}>{valeur}</output>
        )}
        <Bouton petit aria-label={augmenter} disabled={desactive || valeur >= maximum} icone={Plus} onClick={() => { setRefusSaisie(false); onChange(Math.min(maximum, valeur + 1)); }} />
        {sur !== undefined && <span className="compteur-sur">sur {sur}</span>}
      </span>
      {(refus || refusSaisie) && <span className="compteur-refus" role="alert">{refus ?? `Entre ${minimum} et ${maximum}.`}</span>}
    </span>
  );
}
