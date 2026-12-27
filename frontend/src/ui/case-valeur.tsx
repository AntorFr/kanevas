import type { ReactNode } from 'react';

import './valeurs.css';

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
