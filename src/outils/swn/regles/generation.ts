// Generated blocks (G-3, AD-132): pure, deterministic. No database, no clock.
import { createHash } from 'node:crypto'
import { TAILLE_BLOC } from '../carte/tirage.js'
import type { Hex } from './hex.js'

// The size of a block and the density of a hexagon live with the draw of the map, which the page runs too: this file, whose
// former draw needs `node:crypto`, stays on the server.
export { densiteHexagone, TAILLE_BLOC, type ZoneDensite } from '../carte/tirage.js'

export type ChampDensite = (q: number, r: number) => number

/** u in [0, 1): first 6 bytes of SHA-256("<graine>:<q>:<r>") over 2^48. */
export function tirage(graine: string, q: number, r: number): number {
  const h = createHash('sha256').update(`${graine}:${q}:${r}`).digest()
  return h.readUIntBE(0, 6) / 2 ** 48
}

/** Block (bx, by) holds 5bx ≤ q ≤ 5bx+4 and 5by ≤ r ≤ 5by+4; a system exists when u < density. */
export function bloc(graine: string, bx: number, by: number, champ: ChampDensite): Hex[] {
  const res: Hex[] = []
  for (let r = by * TAILLE_BLOC; r < (by + 1) * TAILLE_BLOC; r++) {
    for (let q = bx * TAILLE_BLOC; q < (bx + 1) * TAILLE_BLOC; q++) {
      if (tirage(graine, q, r) < champ(q, r)) res.push({ q, r })
    }
  }
  return res
}
