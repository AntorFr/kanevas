/** Default reach of a jump per unit of engine: the module's `portee_saut` default (twin of `PORTEE_PAR_DEFAUT` in `src/outils/swn/regles/chemin.ts`). */
export const PORTEE_SAUT_PAR_DEFAUT = 5;

/**
 * Reach of one jump, in hexagons: `porteeSaut × (moteur + 1)` (AD-modes-3). The written-once twin in the browser of `portee`
 * of `regles/chemin.ts`, for the line « Portée d'un saut » only: the server alone decides which journey is usable.
 */
export function porteeDuSaut(moteur: number, porteeSaut: number = PORTEE_SAUT_PAR_DEFAUT): number {
  return porteeSaut * (moteur + 1);
}
