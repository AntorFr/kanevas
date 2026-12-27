# AD-ciel-1 — The starfield of a system is one fixed tile that follows the pan slowly and not the zoom; the `voile` only tints it

## Status

In force.

## Context

Binds: B-115, AD-rendu-1, AD-rendu-5, AD-rendu-6.

Prevents: a sky that moves at each load, a grain that grows with the zoom, a tint that is a colour literal.

## Decision

`dessinerFondSysteme(g, largeur, hauteur, pan, centre, voile)` in `frontend/src/outils/swn/galaxie/ciel-systeme.ts` draws the ground `FOND` and the starfield: **one tile** of `TUILE_FOND` = 1 024 px holding `ETOILES_FOND` = 900 stars (`etoilesDuFond()`, drawn from `rng(7)`: no clock, no `Math.random`; the classes and shares of the galaxy, M 30 %, K 25 %, G 20 %, F 13 %, A 8 %, B 4 %: 12 % of the stars are large, of radius 1,1 to 1,8 px and coloured by class, the others pale of radius 0,6 px), repeated as a pattern over the canvas. The tile follows the pan by `PARALLAXE_FOND` = 0,15 (`decalageFond(pan)`) and **not at all by the zoom** (a star is the same pixel at every zoom: AD-rendu-1); the sky is the same for every system and every reload. A system with a `voile` gets, over the stars, one radial gradient of that colour from `rgba(voile, .14)` at the centre of the map to nothing at `0,8 × max(largeur, hauteur)`; a value that is not `#rrggbb` is treated as absent (neutral sky). The `voile` is **data** (the GM's `#rrggbb`), never a token. The function returns `{ etoiles, rayon, voile }` (the count of stars drawn, their mean radius, the tint used), which `CarteSysteme.tsx` puts on the canvas as `data-ciel-fond`, `data-etoiles-rayon` for the screen test.

## Rejected options

scaling the starfield by the zoom (the very defect of AD-rendu-1); a tile in world space (the stars would leave the screen with the pan); a background image (a file for a derived thing).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
