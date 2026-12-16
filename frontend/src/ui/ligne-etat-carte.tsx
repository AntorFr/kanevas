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

/**
 * The line under the pointer of the galaxy (E-21), as the reference map writes it (carte-allure): « hexagone 3, -2 » then what is
 * there — the system's name, « système non défini » for a drawn star, « vide » —, then « 4 cases depuis Vael » when a system is
 * chosen, then the territories the hexagon lies in, joined by « + ».
 */
export function lectureCase(q: number, r: number, quoi: { nom?: string | null; genere?: boolean; depuis?: { nom: string; cases: number } | null; territoires?: readonly string[] } = {}): string {
  const parts = [`hexagone ${q}, ${r}`, quoi.nom ? quoi.nom : quoi.genere ? 'système non défini' : 'vide'];
  if (quoi.depuis) parts.push(`${quoi.depuis.cases} cases depuis ${quoi.depuis.nom}`);
  if (quoi.territoires && quoi.territoires.length > 0) parts.push(quoi.territoires.join(' + '));
  return parts.join(' · ');
}

