# AD-echelle-1 — Detail built by `kanevas-carte-rendu-echelle`: the scale of a system map, in fitted-view pixels

## Status

In force.

## Context

Binds: AD-rendu-1, B-113, B-115 (scale, orbits, names), AD-carte-3 (amended: regular rings).

Prevents: a radius that reads the zoom, a circle between the fit and the radii, a ring that is not a body's own.

## Decision

every size of `carte-geometrie.ts` is in **world units** (`U` = 44 per orbit unit) until `CarteSysteme` multiplies by `ajuste` (the fit of the whole system, from positions, the transition and the zones **only, never from a radius**: a body is at most half a spacing, so the 1.12 margin already holds it; this is what breaks the circle); the zoom multiplies positions and never a radius. `rayonAstre(taille, ecartOrbite, genre, ajuste = 1)` (`ajuste` is the fit, the same factor the formula below multiplies by; a call that leaves it at 1 gets a wrong radius without any type error) takes the spacing in fitted-view pixels (`ecartMonde × ajuste`) and returns a radius in pixels: `max(RAYON_MIN_PX, min(ecartOrbite / 2, taille × U × ajuste × K_CORPS))` for a planet, moon or comet, with `K_CORPS = 4.5` (today's factor), `RAYON_MIN_PX = 3`; a star (and a companion star, genre `compagne`) takes `max(RAYON_MIN_PX, min(ecartOrbite / 2, ETOILE_FACTEUR × brute))` with `ETOILE_FACTEUR = 0.35` and the same brute value (a modest disc; the floor and the cap apply to it too, so a star and a planet of the same size are both 3 px when the floor binds, and a star is strictly smaller only where neither bound binds). The floor wins over the half-spacing. `genre` and `ajuste` are the third and fourth arguments that **refine AD-rendu-1's two-argument signature**; « fitted-view pixels » are the pixels of the view once fitted to the whole system (world units × `ajuste`, `ecartMonde` being a gap in world units), before any zoom. `ecartOrbite` of a body is the smallest gap to **another distinct orbit radius** among the bodies hung on the same centre (`ecartsOrbites(corps)`, pure; two bodies on the same radius do not count as neighbours); a body with no such neighbour (alone on its centre) takes its own orbit radius as gap, and the central star's is its gap to the first orbit (its orbit radius being 0, a star alone takes `RAYON_MIN_PX` through the floor); a moon's is `PAS_LUNE`; a planet that has moons has its `ecartOrbite` capped at `U`, so its radius (at most `U / 2`) stays under `DISTANCE_LUNE_0` (`0.6 U`) and the first moon is never under it. At a low `ajuste` the moons' floor of 3 px can make two tight moons touch: accepted, not tested. `distanceLune(rang)` = `DISTANCE_LUNE_0 + PAS_LUNE × rang` in world units (`0.6 U`, `0.25 U`): it depends on the rank only, never on a radius, so a moon never changes place with a size. `orbitesAstres(disposition)` returns one ring per body that has an orbit (radius from its own `orbite`, and for a moon, around its planet, `distanceLune(rang)`), replacing the regular rings. The corona of a star is a halo handed to `placerEtiquettes` in `obstacles` (`PORTEE_COURONNE`), never part of `rayon`. `Disposition.rayon` is dropped from `etendue`, and `CorpsPlace` of `disposer` carries positions in world units only: `CarteSysteme` computes the screen `rayon` with `rayonAstre(…)` (the same at every zoom) and the sprite side `cote = rayon × 2 / fraction` itself, from `ajuste` it alone knows. Names and hours are drawn at integer pixel positions and sizes.

## Rejected options

a radius in world units multiplied by the zoom (the defect); deriving `ajuste` from the radii (a circle); a bigger floor than 3 px (it would cover two tight orbits).

*Amended:* on the system map, stars, companions, planets and moons are sized by `dimensionsReference` (`ciel-systeme.ts`): their screen radius grows with the zoom, more slowly than it, down to a minimum per kind; a comet takes a fixed hit radius. `rayonAstre`, and the rule that the zoom never touches a radius, hold for the anomalies only.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
