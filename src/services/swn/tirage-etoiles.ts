// The draw of the galaxy's stars (AD-etoiles-6): the only caller of the core's `generation` in the services.
// The core decides (AD-140) on inputs built by `src/outils/swn/carte/tirage.ts`, which the reader of a package calls too; this
// file hands it the core of the server and the exclusions (defined, non-promoted systems, read from `swn_systemes`
// unfiltered, so every reader gets the same draw, AD-etoiles-2).
import type { Db } from '../../db/db.js';
import { chargerModule } from '../../wasm/charger.js';
import {
  TAILLE_BLOC, tirerEtoileComplete as etoileDuBloc, tirerEtoiles as etoilesDuBloc, type EntreesBloc, type EtoileGeneree, type EtoileTiree,
} from '../../outils/swn/carte/tirage.js';

export { entreesBloc, tailleSysteme, type EntreesBloc, type EtoileGeneree, type EtoileTiree } from '../../outils/swn/carte/tirage.js';

interface Coeur {
  tirer_bloc(graine: string, bx: number, by: number, densites: Float64Array, exclus: Uint8Array): string;
  densite_defaut(): number;
}

// Loaded once at import so that the services stay synchronous. A failed load is not a fallback: every draw
// then throws the generic error (the route answers its generic server error, never the old SHA-256 draw).
let coeur: Coeur | undefined;
try {
  coeur = await chargerModule<Coeur>('coeur');
} catch {
  coeur = undefined;
}

function leCoeur(): Coeur {
  if (!coeur) throw new Error('Wasm module "coeur" is missing or unreadable.');
  return coeur;
}

/** Default density of a new galaxy: the core's (AD-etoiles-7). */
export const densiteParDefaut = (): number => leCoeur().densite_defaut();

/** Hexagons of the defined, non-promoted systems of the rectangle of blocks widened by one hexagon, as `q,r`. */
export function systemesExclusants(
  db: Db, galaxieId: number, de: { bx: number; by: number }, a: { bx: number; by: number },
): [number, number][] {
  return (db.prepare(`SELECT q, r FROM swn_systemes WHERE galaxie_id = ? AND promu = 0
    AND q BETWEEN ? AND ? AND r BETWEEN ? AND ? ORDER BY q, r`)
    .all(galaxieId, de.bx * TAILLE_BLOC - 1, (a.bx + 1) * TAILLE_BLOC, de.by * TAILLE_BLOC - 1, (a.by + 1) * TAILLE_BLOC) as { q: number; r: number }[])
    .map(({ q, r }) => [q, r]);
}

export const tirerEtoileComplete = (graine: string, bx: number, by: number, entrees: EntreesBloc): EtoileTiree | null =>
  etoileDuBloc(leCoeur(), graine, bx, by, entrees);

/** The star drawn in a block, or none (zero or one). */
export const tirerEtoiles = (graine: string, bx: number, by: number, entrees: EntreesBloc): EtoileGeneree[] =>
  etoilesDuBloc(leCoeur(), graine, bx, by, entrees);
