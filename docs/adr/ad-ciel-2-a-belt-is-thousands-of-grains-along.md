# AD-ciel-2 — A belt is the rocks along its ring, a cloud is soft gas with rocks; both are seeded by the formation's key, and their colours are the formation's data or the materials'

## Status

In force.

## Context

Binds: B-115, AD-rendu-1, AD-rendu-6.

Prevents: a few uniform points taken for a belt, concentric discs taken for a nebula, rocks that all look alike, a hard edge on a gas, a count that follows the zoom.

## Decision

All in `frontend/src/outils/swn/galaxie/ciel-systeme.ts`; the places are world places of the plan, the same key and parameters always give the same rocks (`rng(hash32(cle))`, no clock, no `Math.random`).

- `rochersDeCeinture(formation, plan, repere)` returns the `Roc[]` `{ x, y, s, mat, i, flip }` of a ring: between its orbits `de` and `a` (over its `arc` when it has one, `arcDeCeinture`), **not uniform**: the density along the ring (clumps and gaps), the width and the middle line vary with the hour, and a belt in three has two strands. The count is `round(600 × (rayon(mid) / U) × W / 0,3 × (arc / 12) × rochers)`, `rochers` defaulting to 1 and `W = a − de`: **`rochers` 0 draws none**, and nothing caps the count. A rock has a size `s` of `0,6 + r⁶ × 6` reference units, a material drawn by weight from `materiauxDe(formation)` (`[[nom, poids], …]`, absent: one `roche`), one of 16 variants `i` and a mirror flag.
- `nuageDe(formation, plan, repere)` returns, computed once per key and parameters, `{ gaz, x0, y0, w, h, bouffees, poussiere, rocs }` for the centres of `centresNuage`. The **gas** exists only when the formation's `brume` is a `#rrggbb` (data, « of its own colour »): `70 ×` the number of centres puffs, summed in a float image at the reference's resolution (`U_REF / U`) so that the cloud has **no outline** and no stack of discs; without `brume` there is no gas. With `n = round(rochers × Σ taille² × 260)` (`rochers` defaulting to 0): `5 n` dust grains of one screen pixel in the colour of a material, and `n` rocks of size `1,2 + r⁴ × 9`, ordered from the smallest; `rochers` 0 draws no rock and no dust.
- `rochersDAmas(cle, x, y, k, materiaux)` gives the 30 rocks of a field of asteroids (an `amas` element), seeded by its key.
- `dessinerRocs(g, rocs, ecran, echelle, etoile, largeur, hauteur, planche)` draws them on screen: a rock under 1,6 px (`tailleRoc(s, echelle)`) is a grain, a square of at least 0,8 px in the mean colour of its material (`roche`, `roche_sombre`, `metal`, `fer`, `glace`, `silicate`; an unknown material takes `roche`); a larger one is the core's stone, the cell `i` of the material's sheet (`CASE_ROCHER` = 96 px a cell, `planche(materiau)` from the core, drawn off the main thread), lit on the side of the star, or a stand-in irregular polygon until the sheet is there. `dessinerNuageReference` draws the gas, then the dust, then the rocks. A rock grows with the zoom slower than the zoom (`loupe`, `k^0,7`), never as the zoom.

`CarteSysteme.tsx` calls them and only sets the attributes the screen test reads: `data-ceinture` (JSON `{ grains, rayon, ceintures }`, the rocks of the densest belt and the mean drawn size), `data-ceinture-grains`, `data-ceinture-rayon`, `data-nuage` (`{ bouffees, asteroides, materiaux }`), `data-amas` and, for the sky, `data-ciel-fond` and `data-etoiles-rayon` (AD-ciel-1). The sky tokens (`--ciel-etoile`, `--ciel-gaz`, `--ciel-roche`, `--ciel-roche-sombre`, `--ciel-metal`, `--ciel-glace`) are read by `lireJetonsCiel` (`ciel-dessin.ts`).

## Rejected options

Perlin noise for the gas (a dependency and a cost per frame for a thing a sum of puffs gives); one picture per rock (the core draws the sheets); drawing the rocks in the SVG layer (thousands of nodes).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
