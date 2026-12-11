// Double tap on the galaxy map (E-21, CG-14): two taps within 350 ms and 10 px do what a double click does.
export interface Appui { t: number; x: number; y: number }

export const DELAI_DOUBLE_TOUCHER = 350;
export const DISTANCE_DOUBLE_TOUCHER = 10;

/** Whether `courant` is the second tap of a double tap after `precedent` (`null`: none before); the limits themselves count. */
export function estDoubleToucher(precedent: Appui | null, courant: Appui): boolean {
  if (!precedent) return false;
  const delai = courant.t - precedent.t;
  return delai >= 0 && delai <= DELAI_DOUBLE_TOUCHER && Math.hypot(courant.x - precedent.x, courant.y - precedent.y) <= DISTANCE_DOUBLE_TOUCHER;
}
