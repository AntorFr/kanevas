import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';

import { classeFamille, type FamilleTable } from './racine';

/** « MJ seul »: what the players never see. A label, not a key: it has no edge. */
export function PastilleMj() {
  return <span className="ts-bloc-mj-seul"><Lock size={14} strokeWidth={1.75} aria-hidden="true" />MJ seul</span>;
}

/**
 * A block of a screen: a plaque at the colour of its family, then its body. The heading is an `h2`.
 * `outils` are keys inside of the plaque, `aide` a plain text at its right.
 */
export function BlocTable({ famille, titre, outils, aide, mjSeul, bord = 'normal', className, children }: {
  famille: FamilleTable;
  titre: string;
  outils?: ReactNode;
  aide?: ReactNode;
  mjSeul?: boolean;
  /** `aucun`: the body lays itself out (a list of rows from edge to edge). */
  bord?: 'normal' | 'aucun';
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`ts-bloc ${classeFamille(famille)}${className ? ` ${className}` : ''}`}>
      <div className={`ts-bloc-plaque${outils ? ' ts-bloc-outillee' : ''}`}>
        <h2 className="ts-bloc-titre">{titre}</h2>
        {outils}
        {(aide || mjSeul) && <span className="ts-bloc-aide">{aide}{mjSeul && <PastilleMj />}</span>}
      </div>
      <div className={`ts-bloc-corps${bord === 'aucun' ? ' ts-bloc-nu' : ''}`}>{children}</div>
    </section>
  );
}
