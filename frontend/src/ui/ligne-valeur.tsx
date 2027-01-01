import type { ReactNode } from 'react';

import { TexteAide, useAide } from './aide-depliable';
import './valeurs.css';

/** The `<ul>` of `LigneValeur` rows. */
export function ListeValeurs({ etiquette, children }: { etiquette: string; children: ReactNode }) {
  return (
    <ul className="liste-valeurs" aria-label={etiquette}>
      {children}
    </ul>
  );
}

/**
 * A 44 px row (E-45): name, its « why » in `--texte-3`, the value (or a `Pastille`) at the right, then `aide`
 * ({nom, texte}: the « ? » of the row, its text unfolding under it). `grisee` is for a refused option, its reason written in
 * `pourquoi`. Under 760 px the name sits above the value. `action` is a node before the value (a button, or why there is
 * none). `nouveau` only marks the row (`data-nouveau`): the screen's style draws it.
 */
export function LigneValeur({
  nom,
  pourquoi,
  valeur,
  aide,
  grisee,
  nouveau,
  action,
}: {
  nom: ReactNode;
  pourquoi?: ReactNode;
  valeur?: ReactNode;
  aide?: { nom: string; texte: string | null | undefined };
  grisee?: boolean;
  nouveau?: boolean;
  action?: ReactNode;
}) {
  const a = useAide(aide?.nom ?? '');
  // A catalogue entry with no text still has its « ? » (the help is a place, not a promise): it says so.
  const texte = aide ? (aide.texte || 'Aucune description.') : null;
  return (
    <li className={`ligne-valeur${grisee ? ' grisee' : ''}`} data-nouveau={nouveau ? '' : undefined}>
      <div className="ligne-valeur-tete">
        <span className="ligne-valeur-texte">
          <span className="ligne-valeur-nom">{nom}</span>
          {pourquoi !== undefined && pourquoi !== null && pourquoi !== '' && <span className="ligne-valeur-pourquoi">{pourquoi}</span>}
        </span>
        {action !== undefined && action !== null && action !== false && <span className="ligne-valeur-action">{action}</span>}
        {valeur !== undefined && <span className="ligne-valeur-valeur">{valeur}</span>}
        {texte && a.bouton}
      </div>
      {texte && a.ouverte && <TexteAide id={a.id} texte={texte} />}
    </li>
  );
}
