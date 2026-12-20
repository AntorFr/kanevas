// Which blocks of the galaxy to ask for, and in what order (`carte-allure`): the map holds the view and a margin around it,
// asked while the reader moves, so the galaxy reads as endless and the hatching of a missing block only shows when the
// connection cannot keep up. Pure, no DOM.
import { BLOCS_MAX } from './geo';

/** A rectangle of blocks, bounds included. */
export interface Rect { bx0: number; bx1: number; by0: number; by1: number }
/** A request: an aligned tile of `BLOCS_MAX` × `BLOCS_MAX` blocks (the server's largest rectangle). */
export interface Tuile { tx: number; ty: number }

/** The margin, in blocks, kept around the view on each side: half the view, at least one block, at most this. */
export const MARGE_BLOCS_MAX = 12;
/** Requests in flight at once (a browser opens six connections to one host). */
export const EN_VOL_MAX = 6;
/** The loader runs at most once per this many ms while the view moves (a throttle, never a wait for the view to settle). */
export const PAS_CHARGEMENT = 100;

/** The view's blocks widened by the margin: half the view on each axis, between one block and `MARGE_BLOCS_MAX`. */
export function zoneVoulue(v: Rect): Rect {
  const mx = Math.min(MARGE_BLOCS_MAX, Math.max(1, Math.ceil((v.bx1 - v.bx0 + 1) / 2)));
  const my = Math.min(MARGE_BLOCS_MAX, Math.max(1, Math.ceil((v.by1 - v.by0 + 1) / 2)));
  return { bx0: v.bx0 - mx, bx1: v.bx1 + mx, by0: v.by0 - my, by1: v.by1 + my };
}

/** The tile holding a block. */
export const tuileDe = (b: number) => Math.floor(b / BLOCS_MAX);

/** The request's rectangle of a tile, as `de` and `a` of the blocks route. */
export function rectDeTuile(t: Tuile): Rect {
  return { bx0: t.tx * BLOCS_MAX, bx1: t.tx * BLOCS_MAX + BLOCS_MAX - 1, by0: t.ty * BLOCS_MAX, by1: t.ty * BLOCS_MAX + BLOCS_MAX - 1 };
}

/**
 * The tiles to ask for: those holding a block of `voulue` that is neither held nor in flight, the tiles touching the view
 * first, then the others, each group from the view's centre outwards.
 */
export function tuilesAManquer(vue: Rect, voulue: Rect, manque: (bx: number, by: number) => boolean): Tuile[] {
  const out: (Tuile & { dedans: boolean; d: number })[] = [];
  const cx = (vue.bx0 + vue.bx1 + 1) / 2, cy = (vue.by0 + vue.by1 + 1) / 2;
  for (let ty = tuileDe(voulue.by0); ty <= tuileDe(voulue.by1); ty++) {
    for (let tx = tuileDe(voulue.bx0); tx <= tuileDe(voulue.bx1); tx++) {
      const r = rectDeTuile({ tx, ty });
      const x0 = Math.max(r.bx0, voulue.bx0), x1 = Math.min(r.bx1, voulue.bx1);
      const y0 = Math.max(r.by0, voulue.by0), y1 = Math.min(r.by1, voulue.by1);
      let utile = false;
      for (let by = y0; by <= y1 && !utile; by++) for (let bx = x0; bx <= x1; bx++) if (manque(bx, by)) { utile = true; break; }
      if (!utile) continue;
      const dedans = r.bx0 <= vue.bx1 && r.bx1 >= vue.bx0 && r.by0 <= vue.by1 && r.by1 >= vue.by0;
      const d = Math.hypot((r.bx0 + r.bx1 + 1) / 2 - cx, (r.by0 + r.by1 + 1) / 2 - cy);
      out.push({ tx, ty, dedans, d });
    }
  }
  out.sort((a, b) => (a.dedans === b.dedans ? a.d - b.d : a.dedans ? -1 : 1));
  return out.map(({ tx, ty }) => ({ tx, ty }));
}

/** Blocks kept in memory: enough for the largest wanted zone (the lowest zoom on a wide screen) twice over. */
export const BLOCS_GARDES = 20000;
