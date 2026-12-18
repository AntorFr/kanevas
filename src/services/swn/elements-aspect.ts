// What an element looks like (B-96): an icon and a colour among closed lists of the server, validated at each write.
// An element has no illustration but a field of asteroids, photographed as a belt (carte-allure); the screen reads these lists
// through `catalogueElements`, never copies them.
import { COULEURS } from './ecriture-carte.js';
import { leCoeur } from './ecriture-systeme.js';

/** `amas` (carte-allure): a field of asteroids, drawn as rocks round its place (its `aspect.materiaux`, as a formation's). */
export const GENRES_ELEMENT = ['vaisseau', 'ville', 'station', 'base', 'autre', 'amas'] as const;
export type GenreElement = (typeof GENRES_ELEMENT)[number];

/** Icons of the element mark: the kinds first (each kind's default), then a few more. */
export const ICONES_ELEMENT = ['vaisseau', 'ville', 'station', 'base', 'autre', 'amas', 'epave', 'balise', 'portail'] as const;
export const COULEURS_ELEMENT = COULEURS;

/** `materiaux`: the rocks of a field (`amas` only), `[name, weight]` pairs as a formation's; `photo` (carte-allure): the settings
 *  of its photograph, a formation's `parametres.photo` (the core's bounds). */
export interface AspectElement { icone: string; couleur: string; materiaux?: [string, number][]; photo?: Record<string, unknown> }

/** The rock materials of a field, as the core takes a formation's: 1 to 16 `[name, weight]`, a name of 1 to 32
 *  characters, a weight in ]0, 100]. `null` when the value is not such a list. */
export function materiauxValides(v: unknown): [string, number][] | null {
  if (!Array.isArray(v) || v.length < 1 || v.length > 16) return null;
  const out: [string, number][] = [];
  for (const m of v) {
    if (!Array.isArray(m) || m.length !== 2) return null;
    const [n, p] = m as unknown[];
    if (typeof n !== 'string' || n.length < 1 || n.length > 32 || typeof p !== 'number' || !Number.isFinite(p) || p <= 0 || p > 100) return null;
    out.push([n, p]);
  }
  return out;
}

/** The settings of a field's photograph, as the core bounds a formation's `photo` (carte-allure): the value re-serialised, or
 *  the core's refusal as an `Error` whose message names the key. */
export function photoValide(v: unknown): Record<string, unknown> {
  const sortie = JSON.parse(leCoeur().valider_formation('nuage', JSON.stringify({ photo: v }))) as { photo: Record<string, unknown> };
  return sortie.photo;
}

/** The icon of a kind and the first colour of the list: what a new or an imported element without aspect reads. */
export const aspectParDefaut = (genre: GenreElement): AspectElement => ({ icone: genre, couleur: COULEURS_ELEMENT[0] });

export const catalogueElements = () => ({
  genres: [...GENRES_ELEMENT], icones: [...ICONES_ELEMENT], couleurs: [...COULEURS_ELEMENT],
});

/** Reads a stored aspect, filling what is missing with the kind's defaults. */
export function aspectLu(genre: GenreElement, stocke: string): AspectElement {
  const defaut = aspectParDefaut(genre);
  try {
    const o = JSON.parse(stocke) as Record<string, unknown>;
    const materiaux = genre === 'amas' ? materiauxValides(o.materiaux) : null;
    // A field's photo was bounded by the core on write: read as it is.
    const photo = genre === 'amas' && o.photo !== null && typeof o.photo === 'object' && !Array.isArray(o.photo) ? o.photo as Record<string, unknown> : null;
    return {
      icone: typeof o.icone === 'string' && (ICONES_ELEMENT as readonly string[]).includes(o.icone) ? o.icone : defaut.icone,
      couleur: typeof o.couleur === 'string' && (COULEURS_ELEMENT as readonly string[]).includes(o.couleur) ? o.couleur : defaut.couleur,
      ...(materiaux ? { materiaux } : {}),
      ...(photo ? { photo } : {}),
    };
  } catch {
    return defaut;
  }
}
