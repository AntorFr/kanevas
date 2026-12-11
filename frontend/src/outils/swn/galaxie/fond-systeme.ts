// The starfield of a system (AD-ciel-1): pure, in screen space, a function of the system key and a tile — never of the zoom.
import { flux } from './carte-geometrie';

export const TUILE_CIEL_PX = 512;
export const ETOILES_PAR_TUILE = 240;
export const ETOILE_MIN_PX = 0.4;
export const ETOILE_MAX_PX = 1.4;
export const PART_TEINTEE = 0.3;
export const PARALLAXE = 0.1;
export const OPACITE_VOILE = 0.14;

export interface TuileCiel { i: number; j: number }
export interface EtoileCiel { x: number; y: number; r: number; l: number; teintee: boolean }

/** The integer tiles covering a `largeur` × `hauteur` screen; `decalage` is the pan already scaled by `PARALLAXE`. */
export function tuilesDuCiel(largeur: number, hauteur: number, decalage: readonly [number, number] = [0, 0]): TuileCiel[] {
  const [dx, dy] = decalage;
  const i0 = Math.floor(dx / TUILE_CIEL_PX), i1 = Math.floor((largeur + dx) / TUILE_CIEL_PX);
  const j0 = Math.floor(dy / TUILE_CIEL_PX), j1 = Math.floor((hauteur + dy) / TUILE_CIEL_PX);
  const out: TuileCiel[] = [];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out.push({ i, j });
  return out;
}

/** The stars of one tile; `x` and `y` are in [0, 1) of the tile. */
export function etoilesDeTuile(cle: string, i: number, j: number): EtoileCiel[] {
  const g = flux(`${cle}:${i}:${j}`);
  const out: EtoileCiel[] = [];
  for (let k = 0; k < ETOILES_PAR_TUILE; k++) {
    out.push({ x: g(), y: g(), r: ETOILE_MIN_PX + g() * (ETOILE_MAX_PX - ETOILE_MIN_PX), l: 0.3 + g() * 0.7, teintee: g() < PART_TEINTEE });
  }
  return out;
}
