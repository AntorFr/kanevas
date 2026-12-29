// The inputs of the draw of a galaxy's stars, and its answer (AD-etoiles-6). The core decides (AD-140); this file builds nine
// densities (lowest zone given, else the galaxy's default) and nine exclusions (defined, non-promoted systems and their six
// neighbours, UNFILTERED: the same draw for every reader, AD-etoiles-2). The zones it is given are those the reader's level
// reads: a hidden zone with a density changes the sky, so a player's sky is drawn again, never cut out of the GM's.
import { contient, type FormeZone } from '../regles/forme.js';
import type { CoeurCarte } from './coeur.js';

export const TAILLE_BLOC = 5;

export interface ZoneDensite extends FormeZone { densite: number | null }

/**
 * Density of a hexagon: the lowest `densite` among the given (already readable) zones containing it; zones with a null
 * density are ignored; none: the default.
 */
export function densiteHexagone(q: number, r: number, zones: readonly ZoneDensite[], defaut: number): number {
  let mini: number | null = null;
  for (const z of zones) {
    if (z.densite === null) continue;
    if (!contient(z, q, r)) continue;
    if (mini === null || z.densite < mini) mini = z.densite;
  }
  return mini ?? defaut;
}

export interface CoordonneesBloc { bx: number; by: number }

/** The block a hexagon lies in. */
export const blocDe = (q: number, r: number): CoordonneesBloc => ({ bx: Math.floor(q / TAILLE_BLOC), by: Math.floor(r / TAILLE_BLOC) });

/** Inclusive block rectangle of at most 12 × 12; safe integer arithmetic also bounds the work of the loops. */
export const rectangleValide = (de: CoordonneesBloc, a: CoordonneesBloc): boolean =>
  [de.bx, de.by, a.bx, a.by].every((n) => Number.isSafeInteger(n) && Number.isSafeInteger(n * TAILLE_BLOC) && Number.isSafeInteger(n * TAILLE_BLOC + TAILLE_BLOC - 1))
  && a.bx >= de.bx && a.by >= de.by && a.bx - de.bx < 12 && a.by - de.by < 12;

/**
 * Hexagons of the defined, non-promoted systems of the rectangle of blocks widened by one hexagon: the twin of the query of
 * the server, which narrows them the same way before the draw goes through them for each block.
 */
export const systemesExclusants = (
  systemes: readonly { q: number; r: number; promu: number }[], de: CoordonneesBloc, a: CoordonneesBloc,
): [number, number][] => systemes
  .filter((s) => s.promu === 0 && s.q >= de.bx * TAILLE_BLOC - 1 && s.q <= (a.bx + 1) * TAILLE_BLOC && s.r >= de.by * TAILLE_BLOC - 1 && s.r <= (a.by + 1) * TAILLE_BLOC)
  .map((s) => [s.q, s.r]);

const VOISINS: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];

export interface EntreesBloc { densites: number[]; exclus: number[]; empreinteExclusions: string }

/** The nine inputs of the block, row-major over `dq, dr ∈ 1..3`; `definis` come from `systemesExclusants`. */
export function entreesBloc(
  bx: number, by: number, zones: readonly ZoneDensite[], defaut: number, definis: readonly (readonly [number, number])[],
): EntreesBloc {
  const exclusHex = new Set<string>();
  const proches: string[] = [];
  for (const [q, r] of definis) {
    if (q < bx * TAILLE_BLOC - 1 || q > bx * TAILLE_BLOC + TAILLE_BLOC || r < by * TAILLE_BLOC - 1 || r > by * TAILLE_BLOC + TAILLE_BLOC) continue;
    proches.push(`${q},${r}`);
    for (const [dq, dr] of VOISINS) exclusHex.add(`${q + dq},${r + dr}`);
  }
  const densites: number[] = [];
  const exclus: number[] = [];
  for (let dq = 1; dq <= 3; dq++) {
    for (let dr = 1; dr <= 3; dr++) {
      const q = bx * TAILLE_BLOC + dq, r = by * TAILLE_BLOC + dr;
      densites.push(densiteHexagone(q, r, zones, defaut));
      exclus.push(exclusHex.has(`${q},${r}`) ? 1 : 0);
    }
  }
  return { densites, exclus, empreinteExclusions: proches.join(';') };
}

/** The star of a block as the core serialises it, or none (the interior's draw needs its size and letter). */
export interface EtoileTiree { q: number; r: number; taille: number; lettre: string }

export function tirerEtoileComplete(coeur: Pick<CoeurCarte, 'tirer_bloc'>, graine: string, bx: number, by: number, entrees: EntreesBloc): EtoileTiree | null {
  const json = coeur.tirer_bloc(graine, bx, by, Float64Array.from(entrees.densites), Uint8Array.from(entrees.exclus));
  return JSON.parse(json) as EtoileTiree | null;
}

/** Size of a drawn star (the core's `t`, 0.65 to 2.1) on the scale of a defined system, 0 to 1 (`docs/donnees.md`). */
export const tailleSysteme = (t: number): number => Math.min(1, Math.max(0, (t - 0.65) / 1.45));

/** A drawn star as the map carries it: `[q, r, taille, lettre]`, `taille` on the scale of a defined system (AD-galaxie-systemes-2). */
export type EtoileGeneree = [number, number, number, string];

/** The star drawn in a block, or none (zero or one). */
export function tirerEtoiles(coeur: Pick<CoeurCarte, 'tirer_bloc'>, graine: string, bx: number, by: number, entrees: EntreesBloc): EtoileGeneree[] {
  const etoile = tirerEtoileComplete(coeur, graine, bx, by, entrees);
  return etoile ? [[etoile.q, etoile.r, tailleSysteme(etoile.taille), etoile.lettre]] : [];
}
