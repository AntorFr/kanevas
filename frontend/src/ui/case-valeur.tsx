import type { ReactNode } from 'react';

import './valeurs.css';

/** What the figure of a `boite` says besides its number: nothing left, gone, still to be written (drawn with dashes: something is missing). */
export type EtatCase = 'zero' | 'parti' | 'a-saisir';

type PropsBoite = {
  nom: string;
  valeur?: ReactNode;
  /** What is recalled under the name (« sur 44 », the formula). */
  secondaire?: ReactNode;
  etat?: EtatCase;
  grande?: boolean;
  /** Name and recall at the right of the figure, not under it. */
  cote?: boolean;
  /** The figure alone: its name is written beside it by the caller (it stays its accessible name). */
  seule?: boolean;
  /** The figure is a button (a roll, a setting); `geste` says what it does (« régler »), in its accessible name. */
  onToucher?: () => void;
  geste?: string;
  /** The button opens a panel, and whether it is open. */
  ouverte?: boolean;
  disabled?: boolean;
  /** Held down by hand: a control board only. */
  appui?: boolean;
  className?: string;
};

/**
 * The figure ALONE is boxed, and may be touched; its name is written under it or beside it (the session table). A read figure is a
 * `role="group"` named in full, a touched one a button whose name says the figure and the gesture. valeurs.css gives the
 * layout, the page that mounts it the colours.
 */
export function CaseBoite({ nom, valeur, secondaire, etat, grande, cote, seule, onToucher, geste, ouverte, disabled, appui, className }: PropsBoite) {
  const ecrit = (x: ReactNode) => (typeof x === 'string' || typeof x === 'number' ? String(x) : null);
  const dit = [nom, etat === 'a-saisir' ? 'à saisir' : ecrit(valeur), ecrit(secondaire)].filter(Boolean).join(' ') + (geste ? `, ${geste}` : '');
  const chiffre = `case-boite-chiffre${etat ? ` ${etat}` : ''}${grande ? ' grande' : ''}${appui ? ' appui' : ''}`;
  return (
    <span className={`case-boite${cote ? ' cote' : ''}${className ? ` ${className}` : ''}`} {...(onToucher ? {} : { role: 'group', 'aria-label': dit })}>
      {onToucher
        ? <button type="button" className={chiffre} aria-label={dit} aria-expanded={ouverte} disabled={disabled} onClick={onToucher}>{valeur}</button>
        : <span className={chiffre} aria-hidden="true">{valeur}</span>}
      {!seule && <span className="case-boite-mots" aria-hidden="true"><b>{nom}</b>{secondaire !== undefined && <small>{secondaire}</small>}</span>}
    </span>
  );
}

/**
 * A framed value (E-45): the figure large, its name small under it (`sante`: the name above). `attribut` shows the score, its name, then the modifier as a pill,
 * `simple` one figure, `sante` « current sur max ». A `role="group"` named by `aria-label`; the hint is in `title`
 * and read through `aria-describedby` (never hover-only: it is also the group's name). `nouveau`
 * only marks the box (`data-nouveau`): the screen's style draws it.
 */
export function CaseValeur({
  variante = 'simple',
  nom,
  valeur,
  secondaire,
  indice,
  abreviation,
  nouveau,
}: {
  variante?: 'attribut' | 'simple' | 'sante';
  nom: string;
  valeur: ReactNode;
  /** The score under an attribute's modifier, or the « sur 24 » of the health. */
  secondaire?: ReactNode;
  indice?: string;
  /** `attribut` only: the abbreviation written in bold before the name (« FOR »). */
  abreviation?: string;
  nouveau?: boolean;
}) {
  const idIndice = indice ? `cv-${nom.replace(/\W+/g, '-')}-indice` : undefined;
  const texteAria = [nom, typeof valeur === 'string' || typeof valeur === 'number' ? String(valeur) : null, typeof secondaire === 'string' || typeof secondaire === 'number' ? String(secondaire) : null]
    .filter((x) => x !== null)
    .join(' ');
  return (
    <div className={`case-valeur ${variante}`} role="group" aria-label={texteAria} title={indice} aria-describedby={idIndice} data-nouveau={nouveau ? '' : undefined}>
      {variante === 'sante' && <span className="case-valeur-nom" aria-hidden="true">{nom}</span>}
      <span className="case-valeur-valeur" aria-hidden="true">{valeur}</span>
      {variante !== 'sante' && <span className="case-valeur-nom" aria-hidden="true">{abreviation && <b>{abreviation}</b>}{abreviation ? <span>{nom}</span> : nom}</span>}
      {secondaire !== undefined && <span className="case-valeur-sec" aria-hidden="true">{secondaire}</span>}
      {indice && <span id={idIndice} className="visuellement-cache">{indice}</span>}
    </div>
  );
}
