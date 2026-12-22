# AD-crateres-2 — Two layers: a list of named craters down to `rmax / 6`, and a cellular layer of small craters below it, bounded by the pixel

## Status

In force.

## Context

[`kanevas-moteur-crateres`] Binds: AD-crateres-1, AD-carte-1.

Prevents: thousands of craters looped over per pixel, a texture finer than the pixel paid for and lost, a cost that grows with the count asked.

## Decision

the list (`crateres`) keeps its count — `crateres_nombre`, or `cratere × 220` on `rocheux`, 60 on an icy body with `cratere_glace` — and its power draw (exponent 2.2) between `rmin = rmax / 6` and `rmax`, sorted largest first, each crater its wear and its reach as before. Below `rmin`, a **cellular layer** (`detail_crateres(b)`): octaves of a grid of cells on the point of the sphere in the body's frame, the first of cell `2 · rmin` across, each next one half as wide; each cell holds at most one crater, drawn from a hash of the body's seed, the octave and the cell (no stream draw, so the layer moves no other draw): whether it holds one (probability `0.55 · densite`), its centre jittered in the cell, its radius 0.25 to 0.45 of the cell, its wear 0.35 to 1; a point reads, in each octave, those of the 27 cells round it that can reach it (at most 27) and sums the same bowl-and-rim profile as the list (`creux`). The octaves stop where a crater would span fewer than 1.5 pixels of the drawing (`Peintre::pixel`, the texel of a map for `dessiner_cartes`), and at `OCTAVES_MAX`, set on the sheet at 3 (AD-crateres-5; the bound is 4): a thumbnail pays one or none, a photograph at 1024 the three. `densite` is `min(1, n / 220)` for the list's count `n` (0 when it draws no crater: `crateres_nombre: 0` or `cratere: 0` leaves a smooth ground, as before), times `cratere_glace` on ice; the layer's depth follows `profondeur` as the list's does. The constants of the layer (0.55, 0.25 to 0.45, 1.5 px, 4 octaves) are set on the sheet of `docs/maquettes/crateres.md` within these bounds and stay in the code as named constants.

## Rejected options

thousands of named craters (a loop of `n` per pixel; the cost the brief rules out); a texture image of craters (the same pattern on every body, seams on the sphere, and a file the core does not draw); a noise that only looks pitted (no rims, nothing for the light to model).

## Consequences

The sheet of the slice, before and after, is `docs/maquettes/crateres.md`; the table of aspect keys (`docs/systemes/carte-spatiale/rendu.md`) says what `cratere`, `crateres_nombre` and `cratere_glace` mean since render version 5.
