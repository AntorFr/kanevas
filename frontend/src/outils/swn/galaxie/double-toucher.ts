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

/** The first click of a mouse double click: where it was (window coordinates) and the hexagon it held, if enterable. */
export interface PremierClic<H> { x: number; y: number; hex: H }

/** What a simple click (`detail === 1`) leaves to retain: the hexagon under it when it is on the map, else nothing (it replaces any earlier one). */
export function retenueApresClic<H>(clic: { x: number; y: number; surCarte: boolean; hex: H | null }): PremierClic<H> | null {
  if (!clic.surCarte || !clic.hex) return null;
  return { x: clic.x, y: clic.y, hex: clic.hex };
}

/** The hexagon a double click enters: the one of the retained first click when the pointer did not move; no delay is read, the browser's click count says it is a double click. */
export function hexDuDoubleClic<H>(retenue: PremierClic<H> | null, dbl: { x: number; y: number }): H | null {
  if (!retenue) return null;
  return Math.hypot(dbl.x - retenue.x, dbl.y - retenue.y) <= DISTANCE_DOUBLE_TOUCHER ? retenue.hex : null;
}

/** After a touch, the mouse events the browser emulates (and a mouse click that follows) are ignored for this long (ms). */
export const GARDE_TACTILE = 600;

/** Whether a click at `maintenant` follows a real touch (`dernier`, `null`: none yet) by less than the guard; the limit itself does not count. */
export function suitUnToucher(dernier: number | null, maintenant: number): boolean {
  return dernier !== null && maintenant - dernier < GARDE_TACTILE;
}
