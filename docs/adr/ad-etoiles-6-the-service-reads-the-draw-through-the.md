# AD-etoiles-6 — The service reads the draw through the core; the cache key gains the exclusions; the shape of the answer is unchanged

## Status

In force.

## Context

Binds: G-4, `cache-blocs.ts`, `lecture-carte.ts`, `ecriture-carte.ts` (`estGenere`).

## Decision

`lireBlocsGeneres` keeps its signature and its answer `{ bx, by, generes: [q, r][] }` (the browser draws the same dots; size and class of a drawn star are available from the core for `-systeme`, not yet shown on E-21 — **amended by AD-rendu-9**: `[q, r, taille, classe][]`, now drawn). The module `src/services/swn/tirage-etoiles.ts` is the only caller of the core's `generation` in the services: it builds the nine densities (`densiteHexagone`) and the nine exclusions (a query of `swn_systemes` for the defined non-promoted systems in the block's rectangle widened by one hexagon — `services/swn/` is the only reader of the tables) and calls the core. The cache key of G-4 gains `empreinteExclusions` (the sorted hexagons of those systems) and `VERSION_GENERATEUR` (the constant 1 until `-reglages`), both in `tirage-etoiles.ts` and `cache-blocs.ts`; the key stays by level for the densities and **not** by level for the exclusions (AD-etoiles-2). `estGenere` (promotion) is unchanged: it asks whether the draw gives a star at `(q, r)` before the new row exists. A visible consequence, documented in G-3 and T-3: placing a **non-promoted** system removes the drawn stars within one hexagon, and retiring it brings them back; a promoted system changes nothing around it.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
