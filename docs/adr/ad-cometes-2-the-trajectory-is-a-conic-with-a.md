# AD-cometes-2 — The trajectory is a conic with a fixed eccentricity through the comet's own place

## Status

In force.

## Context

Binds: B-116, AD-rendu-1, B-91.

Prevents: a trajectory that does not pass through the comet it belongs to, an ellipse the screen cannot hold, a sense chosen by the drawing.

## Decision

`trajectoireDeComete(comete, etoile, rMaxU)` returns `{ points }` in world pixels (nothing else: the screen needs no outline). With `e = EXCENTRICITE_COMETE = 0,96`, `q` the aspect's `perihelie` in orbit units bounded to [`PERIHELIE_MIN_U = 0,1`; the comet's `orbite`] (missing or not a number: `min(1, orbite)`), and raised to `orbite · (1 − e) / (1 + e)` when smaller, so that the aphelion reaches the comet's own distance, `p = q (1 + e)`: the distance to the star at the true anomaly `ν` is `r(ν) = p / (1 + e cos ν)` (the star at a focus, the perihelion at `ν = 0`, the aphelion `q (1 + e) / (1 − e)` far beyond any system). The comet's own distance, **where the map puts it** (`rayonOrbite(orbite) / U`, i.e. `orbite + 0,5` from orbit 1 on, `1,5 · orbite` below), written `d` here and in the bounds above where they say `orbite`, fixes its anomaly `ν₀ = acos(clamp((p / d − 1) / e, −1, 1))` (positive, `0` when `orbite = q`), its bearing `θ₀ = heure / 12 · 2π` (12 at the top, clockwise, B-91) fixes the direction of the perihelion, `ω = θ₀ − s · ν₀`, and `s = +1` unless the aspect's `sens` is negative (`−1`): the point of anomaly `ν` is at the bearing `ω + s · ν` — so `sens` mirrors the trajectory about the star–perihelion axis. The points sample `ν` from `−νmax` to `+νmax` where `r(νmax) = rMaxU` (the outermost orbit of the system × 1,25, at least `orbite`, computed by the screen's caller and passed in), at most `TRAJET_PAS_MAX = 192` points, uniform in `ν` (denser in space near the perihelion), `ν = 0` and `ν = ν₀` always being vertices of the line (added to the sampling, counted in the 192): the **whole trajectory inside the system**, the rest of the ellipse being out of any view. The comet is on its line by construction. All pure, tested on literal values (a point of the line at `q` from the star on the axis; the sum of the distances to both foci constant to 1e-9; `sens` −1 gives the mirror image).

## Rejected options

an eccentricity read from the settings (no such key; the catalogue is `-aspects-socle`'s); a closed ellipse drawn to its aphelion (hundreds of orbits wide: the fit of the map would follow it).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
