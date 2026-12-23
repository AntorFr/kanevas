import { lireCopie } from './retour-stockage';

/**
 * The view carried from one mode to the next (AD-navigation-univers-6): a rectangle of cells, never a content. It travels in the
 * navigation state (`location.state.vue`, kept by react-router under `history.state.usr`), written by `navigate`, never by hand.
 */
export interface RectVue {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

const estNombre = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

export function estRectVue(v: unknown): v is RectVue {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return estNombre(r.x) && estNombre(r.y) && estNombre(r.largeur) && estNombre(r.hauteur) && (r.largeur as number) > 0 && (r.hauteur as number) > 0;
}

/** The rectangle the previous mode (or the surface left by `quitterSurface`) handed over, read once at mount: `location.state.vue`
 * (`history.state.usr.vue`), else the `sessionStorage` copy of this entry's key; null when there is none or it is not a rectangle. */
export function vueInitiale(): RectVue | null {
  if (typeof window === 'undefined') return null;
  const etat = window.history.state as { usr?: { vue?: unknown }; key?: unknown } | null;
  const vue = etat?.usr?.vue;
  if (estRectVue(vue)) return vue;
  const copie = typeof etat?.key === 'string' ? lireCopie(etat.key) : null;
  return copie && estRectVue(copie.vue) ? copie.vue : null;
}
