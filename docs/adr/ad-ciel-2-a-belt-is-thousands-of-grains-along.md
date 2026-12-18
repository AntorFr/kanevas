# AD-ciel-2 — A belt is thousands of grains along its ring, a cloud is soft gas with asteroids; both are pure functions of the formation, and their colours are the formation's data or the gardien's tokens

## Status

In force.

## Context

Binds: B-115, AD-rendu-1, AD-rendu-6.

Prevents: 400 uniform points taken for a belt, concentric discs taken for a nebula, rocks that all look alike, a hard edge on a gas, a count that follows the zoom. *Rule*, in `carte-geometrie.ts` (`grainsAnneau` is **replaced** by `grainsDeCeinture`, and its callers `CarteSysteme.tsx` and `CarteCompacte.tsx` follow): - `grainsDeCeinture(formation, plan)` returns `Grain[]` `{ x, y, r, l, m }` in world pixels, `m` the index of the material in the formation's `materiaux` (`[[nom, poids], …]`, absent: one `roche`); the count is `GRAINS_CEINTURE_MIN = 800` plus `rochers` (bounded to [0 ; 1,5], absent 0,8, as the core's own default) / 1,5 × (`GRAINS_CEINTURE_MAX = 4000` − 800), so a belt of the core's drawn range holds about 1 300 to 3 000 grains; each grain sits at a distance drawn as the **mean of two uniform draws** between the ring's `de` and `a` (denser in the middle, soft at both edges), at any hour (uniform, 0 to 12), with `r` in [0,4 ; 1,6] pixels and `l` in [0,4 ; 1]; the stream is `flux(formation.cle)`, so the same formation gives the same grains and another key another cloud of grains; **every grain lies between the radius of `de` and the radius of `a`**; the materials are drawn by weight. The grain size is in pixels, never multiplied by the zoom (AD-rendu-1); the canvas draws them with `fillRect`, grouped by material (one colour change per material). - `gazDeNuage(formation)` returns, for each centre of `centresNuage`, `PUFFS_PAR_CENTRE = 14` puffs `{ o, h, rayon, alpha }` (orbit, hour and a radius in orbit units drawn between 0,35 and 0,7 of the centre's size, `alpha` between 0,10 and 0,22) from `flux(formation.cle + ':gaz')`, the puffs overlapping so that the cloud has **no outline**: the canvas fills each one with a radial gradient from the colour at `alpha` (drawn twice as dense, capped at 0,5, `GAZ_DENSITE`) to the same colour at 0 at the puff's edge (radius ×1,5, at least 28 px: `GAZ_AMPLEUR`), a frank ample halo as on the E-23 mock-up, the rocks over it at 0,9 opacity. The colour is the formation's `brume` when it is a `#rrggbb` (data, « of its own colour »), else the neutral gas token `--ciel-gaz` (the gardien's verdict); a cloud is never a stack of concentric discs. - `asteroidesDeNuage(formation, plan)` returns the rocks of a cloud: `ASTEROIDES_PAR_CENTRE_MAX = 60` × `rochers` (bounded to [0 ; 1]) × the centre's size, rounded, each `{ x, y, r, sommets, m }` — a position inside the centre's disc, a radius of 1,5 to 4 pixels, `sommets` 5 to 7 radii factors in [0,6 ; 1,1] (an irregular polygon, never a disc), `m` the index of the material drawn by weight of `materiaux` (the cloud's own list: a field is `roche`, `roche_sombre`, `metal`; an icy cloud `roche`, `glace`), from `flux(formation.cle + ':rochers')`. The canvas draws each as its polygon in the material's colour (the gardien's tokens `--ciel-roche`, `--ciel-roche-sombre`, `--ciel-metal`, `--ciel-glace`; an unknown material takes `--ciel-roche`) with a thin lit edge on the side of the star; `rochers` 0 draws none. The canvas draw of all of it is `frontend/src/outils/swn/galaxie/ciel-dessin.ts` (`dessinerFond`, `dessinerCeinture`, `dessinerNuage`), called by `CarteSysteme.tsx`, which only sets the attributes the screen test reads (`data-ciel-fond`, `data-etoiles-rayon`, `data-ceinture`, `data-ceinture-grains`, `data-ceinture-rayon`, `data-nuage`). The same grains feed `CarteCompacte.tsx` (the compact map of the system's sheet), whose draw takes only `grainsDeCeinture` and the gas, not the starfield.

## Decision

See the context.

## Rejected options

Perlin noise for the gas (a dependency and a cost per frame for a thing six puffs give); a sprite of rocks (one picture per material to ship); drawing the grains in the SVG layer (thousands of nodes).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
