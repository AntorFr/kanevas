import type { ReactNode } from 'react';

import './valeurs.css';

/**
 * A framed value (E-45): the figure large, its name small under it (`sante`: the name above). `attribut` shows the score, its name, then the modifier as a pill,
 * `simple` one figure, `sante` « current sur max ». A `role="group"` named by `aria-label`; the hint is in `title`
 * and read through `aria-describedby` (never hover-only: it is also the group's name). `avant` is the value before a
 * level-up, written « ← 13 » under the figure and said in the group's name.
 */
export function CaseValeur({
  variante = 'simple',
  nom,
  valeur,
  secondaire,
  indice,
  abreviation,
  avant,
}: {
  variante?: 'attribut' | 'simple' | 'sante';
  nom: string;
  valeur: ReactNode;
  /** The score under an attribute's modifier, or the « sur 24 » of the health. */
  secondaire?: ReactNode;
  indice?: string;
  /** `attribut` only: the abbreviation written in bold before the name (« FOR »). */
  abreviation?: string;
  avant?: string | number;
}) {
  const idIndice = indice ? `cv-${nom.replace(/\W+/g, '-')}-indice` : undefined;
  const texteAria = [nom, typeof valeur === 'string' || typeof valeur === 'number' ? String(valeur) : null, typeof secondaire === 'string' || typeof secondaire === 'number' ? String(secondaire) : null]
    .filter((x) => x !== null)
    .join(' ') + (avant === undefined ? '' : `, avant ${avant}`);
  return (
    <div className={`case-valeur ${variante}`} role="group" aria-label={texteAria} title={indice} aria-describedby={idIndice}>
      {variante === 'sante' && <span className="case-valeur-nom" aria-hidden="true">{nom}</span>}
      <span className="case-valeur-valeur" aria-hidden="true">{valeur}{avant !== undefined && <> <span className="valeur-avant">← {avant}</span></>}</span>
      {variante !== 'sante' && <span className="case-valeur-nom" aria-hidden="true">{abreviation && <b>{abreviation}</b>}{abreviation ? <span>{nom}</span> : nom}</span>}
      {secondaire !== undefined && <span className="case-valeur-sec" aria-hidden="true">{secondaire}</span>}
      {indice && <span id={idIndice} className="visuellement-cache">{indice}</span>}
    </div>
  );
}
