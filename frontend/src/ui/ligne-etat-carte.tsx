import type { ReactNode } from 'react';

/**
 * The status line of a map (AD-modes-2), bottom left. Two nodes: the announced one (`role="status"`, what was chosen
 * or done) and the hover text, which has no `aria-live` — a pointer crossing the map must not read out a stream.
 * Stateless: the screen hands both texts in; an empty one draws nothing visible.
 */
export function LigneEtatCarte({ annonce, survol, children }: { annonce?: ReactNode; survol?: string | null; children?: ReactNode }) {
  return (
    <div className="ligne-etat-carte">
      <p className="lec-annonce" role="status" aria-live="polite">{annonce}</p>
      {survol ? <p className="lec-survol" data-survol="">{survol}</p> : null}
      {children}
    </div>
  );
}

/** « 3 · -2 » (E-21): the hexagon under the pointer, then the name of the system when there is one. */
export function texteSurvolCase(q: number, r: number, nom?: string | null): string {
  return nom ? `${q} · ${r} · ${nom}` : `${q} · ${r}`;
}

