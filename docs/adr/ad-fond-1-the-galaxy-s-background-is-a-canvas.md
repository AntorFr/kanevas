# AD-fond-1 — The galaxy's background is a canvas layer under the drawing, from one pure file, with named constants

## Status

In force.

## Context

Binds: B-117, AD-rendu-5, AD-rendu-6, AD-masquer-1.

Prevents: a grain count proportional to the galaxy, a veil that reveals a hidden system, two readers seeing two skies, a hex literal that is not data.

## Decision

(1) `frontend/src/outils/swn/galaxie/ciel-galaxie.ts` holds the sky as the class `Ciel(graine, voilesDe)`: pure but for the canvas context it draws on (no DOM, no clock, no `Math.random`). `graine` is `hash32('galaxie-' + id)` (the file's own `hash32`/`rng`, a seeded hash and the mulberry32 stream); a tile `(i, j)` is drawn from `rng(i · 73856093 ^ j · 19349663 ^ 0x9e3779b9 ^ graine)` for the dust and the detail veils, a large tile from `rng(i · 83492791 ^ j · 29765729 ^ 0x7f4a7c15 ^ graine)`; `voilesDe(q, r)` gives the hues allowed at a hexagon, or `null`. (2) Constants, named in the file (`TUILE` 700, `GT` 3 200, the eight hues of `VOILES`, the six `TEINTES_ZONE`; values in `docs/systemes/carte-spatiale/rendu.md`, « Background of the galaxy »). (3) The sky is drawn by `dessinerGalaxie` on the `<canvas>` of `CielGalaxie.tsx`, placed **behind** the SVG of `Carte.tsx` (same container, same pan and zoom, `aria-hidden`, no pointer event, `data-fond` the galaxy's key), redrawn at the next animation frame after any change of the view or the scene; the SVG keeps every interaction. (4) The dust grains are always drawn (a square of at least 1,6 world px); the count of tiles drawn is bounded by the map's lowest zoom (`ZOOM_REFERENCE_MIN` of `Carte.tsx`, 0,08, once the view is framed; `zoomDecouverte` before), and the tiles kept in memory by 600. (5) A veil is **tinted** only by a **zone the reader reads**: the hue of a large region comes from the `couleur` of the first readable zone that holds the hexagon of its centre (`contientHexagone`: a polygon, or the ranges of a set zone), by `TEINTES_ZONE`; with no such zone, any of the eight hues — the veil is drawn all the same, so that a hidden zone leaves no hole. `zonesLues` is what the view already holds (the guarded read of the zones), so a hidden zone and a hidden system colour nothing and a Player and a GM in Player mode draw the same tiles; the GM outside Player mode draws the tint of the zones he reads. (6) The hues are **data of the drawing** (AD-rendu-6), written once in `ciel-galaxie.ts`, not tokens; the canvas has its own night ground (`FOND`, the same in both themes: a canvas reads no CSS variable) and the veils are translucent tints.

## Rejected options

an SVG node per grain (thousands of nodes at every zoom); a server-rendered image of the sky (a read for decoration, and a secret one day); a random seed per load (the sky would move).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
