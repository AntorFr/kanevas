import type { ReactNode } from 'react';

import { classeFamille, type FamilleTable } from './racine';

// STAND-INS, to be replaced by the primitives (`primitives.css`): the figure in its box, and the picture of someone.
// The components of structure receive both as nodes; only `propre-seance.tsx` draws a figure by itself, with `CaseProvisoire`.

/** A figure in its box: 44 px high, a bar at the foot when it can be touched. */
export function CaseProvisoire({ famille, valeur, sur, nom, etat = 'normal', onToucher }: {
  famille: FamilleTable;
  valeur: number | string;
  /** The maximum, written small after the figure. */
  sur?: number | string;
  /** Accessible name; it says the value. */
  nom: string;
  /** `zero`: full and grey, down. `parti`: dashes, no longer in the fight. */
  etat?: 'normal' | 'zero' | 'parti';
  onToucher?: () => void;
}) {
  const classe = `ts-case-prov ${classeFamille(famille)}${etat === 'normal' ? '' : ` ts-case-${etat}`}`;
  const dedans: ReactNode = <>{valeur}{sur !== undefined && <small>/{sur}</small>}</>;
  if (!onToucher) return <span className={classe} role="img" aria-label={nom}>{dedans}</span>;
  return <button type="button" className={`${classe} ts-case-touche`} aria-label={nom} onClick={onToucher}>{dedans}</button>;
}

/** The picture of someone or of a ship: the initials when there is none, and the frame of its side. It fills the place it is given. */
export function ImageProvisoire({ initiales, src, camp }: { initiales: string; src?: string; camp?: 'joueur' | 'ennemi' | 'allie' | 'neutre' }) {
  return (
    <span className={`ts-image-prov${camp ? ` ts-camp-${camp}` : ''}`} aria-hidden="true">
      {src ? <img src={src} alt="" /> : <span>{initiales}</span>}
    </span>
  );
}
