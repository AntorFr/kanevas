/**
 * What the reading of the star map asks of the Rust core. The loaded Wasm module satisfies it as it is, on the server
 * (`src/wasm/charger.ts`) and in the page (`frontend/src/wasm/charger.ts`): one `.wasm`, so the same bytes on both sides. The
 * files of this folder never load it: who calls them hands it over.
 */
export interface CoeurCarte {
  tirer_bloc(graine: string, bx: number, by: number, densites: Float64Array, exclus: Uint8Array): string;
  tirer_systeme(q: number, r: number, taille: number, lettre: string, version: number, valeurs: string): string;
  transition_defaut(astres: string, formations: string): number;
  graine_de(cleSysteme: string, cleCorps: string): number;
  heure_vers_voisin(q1: number, r1: number, q2: number, r2: number): number;
}
