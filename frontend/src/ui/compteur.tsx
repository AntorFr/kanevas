import { Minus, Plus } from 'lucide-react';
import { useState, type ComponentType, type ReactNode } from 'react';

import { Bouton } from './composants';
import './compteur.css';

/** What the caller's own − and + receive (`bouton`): the bounds are already applied. */
export interface PropsBoutonCompteur {
  sens: 'moins' | 'plus';
  /** Accessible name. */
  nom: string;
  disabled: boolean;
  onClick: () => void;
}

export interface PropsCompteur {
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
  /** Draws − and + instead of the small `Bouton` (the session table gives its round keys). */
  bouton?: ComponentType<PropsBoutonCompteur>;
  /** Draws the value instead of the plain figure (a boxed one, which may be a key); ignored with `saisie`. */
  centre?: ReactNode;
  className?: string;
}

/** The markup of the stepper (a plain function: `Compteur` stays a pure function of its props), the value part (`centre`) and the refusal line given by the caller. */
function marque({ valeur, minimum, maximum, onChange, etiquette, diminuer, augmenter, sur, desactive, bouton: Touche, className }: PropsCompteur, centre: ReactNode, refus?: string) {
  const moins = { disabled: desactive || valeur <= minimum, onClick: () => onChange(Math.max(minimum, valeur - 1)) };
  const plus = { disabled: desactive || valeur >= maximum, onClick: () => onChange(Math.min(maximum, valeur + 1)) };
  return (
    <span className={className ? `compteur ${className}` : 'compteur'}>
      <span className="vx-stepper" role="group" aria-label={etiquette}>
        {Touche ? <Touche sens="moins" nom={diminuer} {...moins} /> : <Bouton petit aria-label={diminuer} icone={Minus} {...moins} />}
        {centre}
        {Touche ? <Touche sens="plus" nom={augmenter} {...plus} /> : <Bouton petit aria-label={augmenter} icone={Plus} {...plus} />}
        {sur !== undefined && <span className="compteur-sur">sur {sur}</span>}
      </span>
      {refus && <span className="compteur-refus" role="alert">{refus}</span>}
    </span>
  );
}

/**
 * Whole-number stepper (E-45 hit points and strain, the quantity of a ship's line): « − », the value, « + », bounded by
 * `minimum` and `maximum` (a bound reached greys its button), an optional « sur N », and the refusal line under it.
 * The buttons are 44 px on a coarse pointer. Extracted from the workshop's quantity stepper (the charte: one stepper).
 */
export function Compteur(props: PropsCompteur) {
  if (props.saisie) return <CompteurSaisi {...props} />;
  return marque(props, props.centre ?? <output aria-label={props.etiquetteValeur ?? props.etiquette}>{props.valeur}</output>, props.refus);
}

/** The typed variant: the value is a box, checked on Enter or on leaving it; a refused text goes back to the value and says its bounds; Escape gives the typed text up. */
function CompteurSaisi(props: PropsCompteur) {
  const { valeur, minimum, maximum, onChange, desactive } = props;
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
  return marque(
    { ...props, onChange: (v) => { setRefusSaisie(false); onChange(v); } },
    <input
      className="compteur-saisie" type="text" inputMode="numeric" autoComplete="off" disabled={desactive} aria-label={props.etiquetteValeur ?? props.etiquette}
      value={brut ?? String(valeur)} onChange={(e) => setBrut(e.target.value)} onFocus={(e) => e.target.select()} onBlur={valider}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); valider(); return; }
        // Only a typed text is given up: with none, Escape stays the dialog's or panel's that holds the box.
        if (e.key === 'Escape' && brut !== null) { e.preventDefault(); e.stopPropagation(); setBrut(null); setRefusSaisie(false); }
      }}
    />,
    props.refus ?? (refusSaisie ? `Entre ${minimum} et ${maximum}.` : undefined),
  );
}
