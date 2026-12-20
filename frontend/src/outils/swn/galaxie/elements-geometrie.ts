// Where the marks of the elements sit on the map (E-23, B-96): pure, no DOM. An element by orbit and hour sits on that orbit. One on a
// body is drawn round it as the reference map draws its satellites (carte-allure): at its rank and bearing round the body
// (`autour`), the mark clear of the body's drawn disc and one moon step further per rank; without them, at the rank after the
// body's moons and on a bearing spread among the body's drawn elements. An element on a body that is not in orbit (a city, a
// base, any element without `autour` whose kind does not orbit) is on its surface: not drawn, listed in the body's « Lieux ».
import { rayonOrbite, type CorpsPlace, type Plan } from './carte-geometrie';
import { PAS_LUNE_REF } from './ciel-systeme';
import type { ElementSysteme } from './types';

/** Side of a mark, in screen pixels: the ring and its hit target (at least 24 px). */
export const COTE_MARQUE = 28;
/** Elements by orbit and hour at the same place sit side by side. */
const ECART_VOISINS = COTE_MARQUE + 4;
/** The kinds that orbit a body: drawn round it even without a rank and a bearing of their own. */
const GENRES_EN_ORBITE: ReadonlySet<string> = new Set(['station', 'vaisseau', 'amas']);
/** The radius a mark keeps round its centre: the reference adds the satellite's own radius to its distance (`rayonMonde`, 7 px
 *  for its points); Kanevas keeps its larger marks, so half their side, and the mark stays clear of the body's disc. */
const RAYON_MARQUE = COTE_MARQUE / 2;

/** Whether the map draws an element: one on an orbit always; one on a body when it is in orbit round it. */
export const elementDessine = (e: ElementSysteme): boolean => e.sur === null || !!e.autour || GENRES_EN_ORBITE.has(e.genre);

/** `autour`: the circle (screen) an element on a body turns on, centred on the body, for its orbit ring. */
export interface MarquePlacee { cle: string; element: ElementSysteme; x: number; y: number; autour?: { cx: number; cy: number; rayon: number } }

const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** The screen position of each drawn element (`elementDessine`): `ecran` maps a world point to the screen, `echelle` is the
 *  world-to-screen scale. */
export function placerMarques(
  elements: readonly ElementSysteme[], corps: readonly CorpsPlace[], plan: Plan,
  ecran: (x: number, y: number) => [number, number], echelle: number,
  /** Screen radius of each body (`dimensionsCorps`): the marks keep clear of the disc. */
  rayons: ReadonlyMap<string, number> = new Map(),
): MarquePlacee[] {
  const dessines = elements.filter(elementDessine);
  // Rank after the body's moons, and a spread bearing, for an element round a body without its own.
  const lunes = new Map<string, number>();
  for (const c of corps) if (c.astre.genre === 'lune' && c.astre.parent_cle) lunes.set(c.astre.parent_cle, (lunes.get(c.astre.parent_cle) ?? 0) + 1);
  const nombreParCorps = new Map<string, number>();
  for (const e of dessines) if (e.sur !== null) nombreParCorps.set(e.sur, (nombreParCorps.get(e.sur) ?? 0) + 1);
  const parCorps = new Map<string, number>();
  const voisins = new Map<string, number>();
  return dessines.map((e) => {
    const mere = e.sur === null ? undefined : corps.find((c) => c.cle === e.sur);
    if (mere) {
      const k = parCorps.get(mere.cle) ?? 0;
      parCorps.set(mere.cle, k + 1);
      const rang = e.autour ? e.autour.rang : (lunes.get(mere.cle) ?? 0) + k + 1;
      const heure = e.autour ? e.autour.heure : (1.5 + (12 * k) / (nombreParCorps.get(mere.cle) ?? 1)) % 12;
      const [cx, cy] = ecran(mere.x, mere.y);
      const rayon = (rayons.get(mere.cle) ?? 0) * 1.45 + PAS_LUNE_REF * echelle * rang + RAYON_MARQUE;
      const t = (heure * Math.PI) / 6;
      return { cle: e.cle, element: e, x: cx + Math.sin(t) * rayon, y: cy - Math.cos(t) * rayon, autour: { cx, cy, rayon } };
    }
    const [wx, wy] = plan(rayonOrbite(Math.max(0, num(e.orbite))), num(e.heure));
    const [x, y] = ecran(wx, wy);
    const cle = `${num(e.orbite)}|${num(e.heure)}`;
    const j = voisins.get(cle) ?? 0;
    voisins.set(cle, j + 1);
    return { cle: e.cle, element: e, x: x + j * ECART_VOISINS, y };
  });
}
