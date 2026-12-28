// The measures of the players' screen that depend on what it shows: pure functions, in cqh (1 % of the height of the screen).

/** No text of the players' screen goes under this: it is read across a room. */
export const PLANCHER_CQH = 4.5;

/** The most bricks drawn: beyond, a brick would be thinner than a line. */
const BRIQUES_MAX = 60;
/** The same above an order, where the tower has a third of the place. */
const BRIQUES_MAX_ORDRE = 40;
/** How many bricks a gauge draws: one a point. Under zero, none. */
export const nombreDeBriques = (valeur: number, surUnOrdre = false): number => Math.min(surUnOrdre ? BRIQUES_MAX_ORDRE : BRIQUES_MAX, Math.max(0, valeur));
/** The height of a brick: 5.4, less when the tower would leave its place (78; above an order 26, its name under it). */
export const hauteurBrique = (nombre: number, surUnOrdre: boolean): number => Math.min(5.4, (surUnOrdre ? 26 : 74) / Math.max(1, nombre) - 0.25);
/** From amber to red in ten bricks, in percent. */
export const rangBrique = (index: number): number => Math.round(Math.min(1, index / 9) * 100);

/** The size of a text that must stay in sight whatever its length: the first step whose length is not passed. */
export const corpsDuTexte = (texte: string, paliers: readonly (readonly [longueur: number, corps: number])[], dernier: number): number =>
  Math.max(PLANCHER_CQH, paliers.find(([longueur]) => texte.length <= longueur)?.[1] ?? dernier);

/** How an order shows its heads: people (three by four; ours wider, square), or ships (lying down, whole). */
export type FormeOrdre = 'personnes' | 'vaisseaux';

/** Average width of a letter of the row, for a text of 4.5. */
const LETTRE = 2.5;
/** The most a name takes in the row before it is cut. */
const NOM_MAX = 18;

/**
 * The row of those who follow always fits: its names go first, then its cards shrink. `noms` are the names shown under the cards
 * (`''` for none). Returns the height of a card, and whether the names went.
 */
export function mesurerFile(tetes: readonly { aNous: boolean; nom: string }[], forme: FormeOrdre, seule: boolean): { hauteur: number; serree: boolean } {
  const large = (forme === 'vaisseaux' ? 82 : 113) + (seule ? 39 : 0);
  if (tetes.length === 0) return { hauteur: 12, serree: false };
  const rapport = (t: { aNous: boolean }): number => (forme === 'vaisseaux' ? 1.6 : t.aNous ? 1 : 0.75);
  const nommee = tetes.reduce((somme, t) => somme + Math.max(12 * rapport(t), Math.min(NOM_MAX, t.nom.length * LETTRE)) + 1.9, 0);
  const serree = nommee > large;
  if (!serree) return { hauteur: 12, serree };
  return { hauteur: Math.min(12, (large - tetes.length * 1.1 - 1.5) / tetes.reduce((somme, t) => somme + rapport(t), 0)), serree };
}
