// The sky's tokens for a 2D canvas (AD-ciel-1 to 3): a canvas cannot take a CSS variable, so the map reads them off an element.
// The sky, belts and clouds themselves are drawn as the reference map draws them (`ciel-systeme.ts`, carte-allure).

export interface JetonsCiel { etoile: string; gaz: string; roche: string; rocheSombre: string; metal: string; glace: string }

/** The six sky tokens, read off an element (a canvas cannot take a CSS variable). */
export const lireJetonsCiel = (el: Element): JetonsCiel => {
  const s = getComputedStyle(el);
  const v = (n: string) => s.getPropertyValue(n).trim();
  return { etoile: v('--ciel-etoile'), gaz: v('--ciel-gaz'), roche: v('--ciel-roche'), rocheSombre: v('--ciel-roche-sombre'), metal: v('--ciel-metal'), glace: v('--ciel-glace') };
};
