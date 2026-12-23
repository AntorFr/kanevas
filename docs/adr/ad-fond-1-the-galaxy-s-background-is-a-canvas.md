# AD-fond-1 — The galaxy's background is a canvas layer under the drawing, from one pure file, with named constants

## Status

In force.

## Context

Binds: B-117, AD-rendu-5, AD-rendu-6, AD-masquer-1.

Prevents: a grain count proportional to the galaxy, a veil that reveals a hidden system, two readers seeing two skies, a hex literal that is not data.

## Decision

(1) `frontend/src/outils/swn/galaxie/fond-etoile.ts` is pure (no DOM, no clock, no `Math.random`): `tuilesVisibles(vue, k)` lists the tiles of the visible rectangle (`{ poussiere, region }`; the detail veils follow the 700 px dust grid, only the large regions have their 3 200 px grid) and `fondDeLaGalaxie({ cle, vue, k, zonesLues, noyau? })` returns `{ grains, voiles, voilesRegion }`; it needs the core loaded first (`preparerFond()` in the browser, or the `noyau` argument in a test); the seed is the core's `hash32` (the Wasm export, as `-galaxie-systemes` already binds it) of `<cle>:<nature>:<tx>:<ty>`, `cle` being `galaxie-<id>` and `nature` `g` (dust grains), `d` (detail veils) or `r` (large regions); the generator is the core's `mulberry32`, read through the Wasm export `rng_suite(graine, n)`, which returns the first `n` reals at once: a grain or a veil consumes four in this order, x, y, radius, opacity (the order is part of « same key, same sky »). (2) Constants, named in the file and tested at k = 1, 0,25 and 0,1 (values in `docs/systemes/carte-spatiale.md`, « Background of the galaxy »). (3) The layer is a `<canvas>` placed **behind** the existing SVG of `Carte.tsx` (same container, same pan and zoom, `aria-hidden`, no pointer event), redrawn at each view change by `requestAnimationFrame` and at theme change; the SVG keeps every interaction. (4) Dust grains are drawn only while `k ≥ 0,15`: under it a tile's 80 grains are under a pixel and a whole map would cost thousands of arcs for nothing; the veils alone carry the zoomed-out sky. The grain cut bounds the arcs, not the tiles (the veils still use them): the count of visible tiles is bounded by the map's minimal zoom (`TAILLE_FOND`, `carte-cadrage.ts`, k ≈ 0,14), and a lower minimal zoom would have to bound it again. (5) A veil is **tinted** only by a **zone the reader reads**: the tint of a tile comes from the `couleur` of the readable zone that holds the tile's centre (a polygon, or the ranges of a set zone, the centre taken to a hexagon; table of palette name to hue in `docs/systemes/carte-spatiale.md`); with no such zone, one of eight fixed hues of the file picked by the tile's hash — the veil is drawn all the same, so that a hidden zone leaves no hole. `zonesLues` is what the view already holds (the guarded read of the zones), so a hidden zone and a hidden system colour nothing and a Player and a GM in Player mode draw the same tiles; the GM outside Player mode draws the tint of the zones he reads. (6) The hues are **data of the drawing** (AD-rendu-6), written once in `fond-etoile.ts`, not tokens; the base colour of the sky stays the `--ciel*` tokens, and nothing is drawn light-on-light in the light theme: the layer is transparent and the ground of the map follows the theme (`--surface-2`): the grains take the neutral text token `--texte-3`, so they read in both themes, and the veils are translucent tints.

## Rejected options

an SVG node per grain (thousands of nodes at every zoom); a server-rendered image of the sky (a read for decoration, and a secret one day); a random seed per load (the sky would move).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
