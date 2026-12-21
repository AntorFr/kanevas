# AD-reglages-4 — The count before « Appliquer » is one core call per drawn system, over a bounded extent

## Status

In force.

## Context

Binds: AD-147 (« the count is computed by the service »), P-23.

Prevents: a count that disagrees with the draw it announces, an unbounded loop on a request thread.

## Decision

`apercuReglages(db, acteur, universId, galaxieId, proposition)` (`services/swn/reglages.ts`; a GM outside Player mode, else `introuvable` / `refuse` as the writes of the tool) takes `proposition = { densite?, version_generateur?, valeurs? , aspects? }`, validates it exactly as the write would (same function) and answers `{ tires_changent, definis_inchangent, etendue }` without writing. *The extent* is computed by the service (`etendueApercu`, constants `RAYON_ORIGINE`, `MARGE_BLOCS`, `PLAFOND_BLOCS`): the blocks of the square of 25 blocks (125 hexagons) of radius around the hexagon `(0, 0)`, **widened to the bounding box of the galaxy's defined systems and zones plus two blocks**, capped at 160 × 160 blocks (25 600 draws); `etendue` is returned so that the screen says « sur 250 × 250 hexagones » when it is not the square of origin. *Counting*: for every block of the extent the service builds, with `tirage-etoiles.ts`'s own code path, the stars of the current state and of the proposed state (current/proposed density and version; the exclusions and zone densities are the same); the hexagons that hold no `swn_systemes` row are the **drawn systems**; one counts a hexagon in `tires_changent` when it holds a star in only one of the two states, or in both with an interior that differs — the service compares the two `tirerInterieur(...)` outputs (the core's `tirer_systeme`, called through the wasm module) as strings, in TypeScript. A proposal that cannot move any position, any interior, counts **0** (a change of aspects only, or of nothing). The loop runs on the request thread, bounded by the extent and a deadline `DELAI_APERCU_MS` of 10 s; failure or deadline answers `indisponible` (503, fixed message), and the screen keeps « Appliquer » disabled with « Réessayer ».

## Rejected options

counting on the browser (it has neither the zones nor the hidden systems); a sampled estimate (the sentence says « N systèmes », a number the GM will compare after).

## Consequences

the extent is one constant.
