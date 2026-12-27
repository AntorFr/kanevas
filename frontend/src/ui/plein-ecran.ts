// Full screen of the two maps (AD-pleinecran-1): pure states and sizes, no DOM, no clock.

/** `page`: in the page; `natif`: the browser's Fullscreen API; `fenetre`: the container takes the window by layout. */
export type EtatPlein = 'page' | 'natif' | 'fenetre';

/** The height of the map in the page never goes under this (px). */
export const HAUTEUR_PAGE_MIN = 320;

/** The button: from `page` to the native way when the API exists, else to the layout; from any other state back to `page`. */
export function basculer(etat: EtatPlein, apiDisponible: boolean): EtatPlein {
  if (etat !== 'page') return 'page';
  return apiDisponible ? 'natif' : 'fenetre';
}

/** The browser refused the native request: the layout way takes over. */
export function apresRefus(etat: EtatPlein): EtatPlein {
  return etat === 'natif' ? 'fenetre' : etat;
}

/** The browser left its own full screen (its own key, a gesture): the page is back. */
export function apresSortieNative(etat: EtatPlein): EtatPlein {
  return etat === 'natif' ? 'page' : etat;
}

/** Height of the map in the page: the window below the header, never under `HAUTEUR_PAGE_MIN`. */
export function hauteurPage(hauteurFenetre: number, hauteurEntete: number): number {
  return Math.max(HAUTEUR_PAGE_MIN, hauteurFenetre - hauteurEntete);
}
