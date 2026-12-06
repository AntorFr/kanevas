// The portrait of a system (AD-apercus-1, AD-rendu-4): a pure layout over the interior the guarded read gave. No DOM, no clock,
// no random: the same interior and the same frame always give the same picture, and it places nothing the read did not carry.
import type { AstreSysteme, InterieurSysteme } from './types';

/** The frame is 3:2, wider than high. */
export const PORTRAIT_RATIO = 3 / 2;
/** The star is a disc of this radius, in heights of the frame, whose centre sits `PORTRAIT_ETOILE_CX` heights from the left edge (negative: only its edge shows). */
export const PORTRAIT_ETOILE_RAYON = 0.8;
export const PORTRAIT_ETOILE_CX = -0.4;
/** Gap, in heights of the frame, between the star's edge and the first slot, and between the last slot and the right edge. */
export const PORTRAIT_MARGE = 0.06;
/** At most this many planets and comets are drawn in the row; the others are counted in `omis`. */
export const PORTRAIT_MAX = 8;
/** A body's side, as a part of its slot, from the smallest `taille` to `PORTRAIT_TAILLE_PLEINE` and above. */
export const PORTRAIT_COTE_MIN = 0.4;
export const PORTRAIT_COTE_MAX = 0.75;
export const PORTRAIT_TAILLE_PLEINE = 1;
/** A moon is drawn at this part of its planet's side, centred on the planet's lower right. */
export const PORTRAIT_LUNE_PART = 1 / 3;
export const PORTRAIT_LUNE_DECALAGE = Math.SQRT1_2 / 2;

export interface CorpsPortrait { cle: string; x: number; y: number; cote: number }
export interface Portrait {
  etoile: { cx: number; cy: number; rayon: number };
  corps: CorpsPortrait[];
  /** Planets and comets left out of the row. */
  omis: number;
}

const fini = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** Row order: orbit (a body with none after the others), then hour, then key. */
function avant(a: AstreSysteme, b: AstreSysteme): number {
  const oa = fini(a.orbite) ? a.orbite : Infinity;
  const ob = fini(b.orbite) ? b.orbite : Infinity;
  if (oa !== ob) return oa < ob ? -1 : 1;
  const ha = fini(a.heure) ? a.heure : 0;
  const hb = fini(b.heure) ? b.heure : 0;
  if (ha !== hb) return ha - hb;
  return a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0;
}

/** The layout of `interieur` in a frame of `largeur` × `hauteur` (pixels, 3:2 by the caller). A moon of an omitted planet is omitted with it. */
export function composerPortrait(interieur: Pick<InterieurSysteme, 'astres'> | null | undefined, { largeur, hauteur }: { largeur: number; hauteur: number }): Portrait {
  const etoile = { cx: PORTRAIT_ETOILE_CX * hauteur, cy: hauteur / 2, rayon: PORTRAIT_ETOILE_RAYON * hauteur };
  const astres = interieur?.astres ?? [];
  const rang = astres.filter((a) => a.genre === 'planete' || a.genre === 'comete').sort(avant);
  const gardes = rang.slice(0, PORTRAIT_MAX);
  const debut = etoile.cx + etoile.rayon + PORTRAIT_MARGE * hauteur;
  const fin = largeur - PORTRAIT_MARGE * hauteur;
  // One slot width for every system: a body's place never depends on how many others the system has.
  const fente = Math.max(0, (fin - debut) / PORTRAIT_MAX);
  const corps: CorpsPortrait[] = [];
  gardes.forEach((a, i) => {
    const t = fini(a.taille) ? Math.min(1, Math.max(0, a.taille / PORTRAIT_TAILLE_PLEINE)) : 0;
    const cote = fente * (PORTRAIT_COTE_MIN + (PORTRAIT_COTE_MAX - PORTRAIT_COTE_MIN) * t);
    const x = debut + fente * (i + 0.5);
    const y = hauteur / 2;
    corps.push({ cle: a.cle, x, y, cote });
    // The first moon of a planet (row order), at a third of its side, on its lower right.
    const lune = a.genre === 'planete' ? astres.filter((l) => l.genre === 'lune' && l.parent_cle === a.cle).sort(avant)[0] : undefined;
    if (lune) corps.push({ cle: lune.cle, x: x + cote * PORTRAIT_LUNE_DECALAGE, y: y + cote * PORTRAIT_LUNE_DECALAGE, cote: cote * PORTRAIT_LUNE_PART });
  });
  return { etoile, corps, omis: rang.length - gardes.length };
}
