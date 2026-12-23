# AD-cometes-2 — The trajectory is a conic whose aphelion is four times the transition, through the comet's own place

## Status

In force.

## Context

Binds: B-116, AD-rendu-1, B-91.

Prevents: a trajectory that does not pass through the comet it belongs to, an ellipse the screen cannot hold, a sense chosen by the drawing.

## Decision

`trajectoireDeComete(comete, etoile, transitionU, autourCompagne)` in `carte-geometrie.ts` returns `{ points }` in world pixels (nothing else: the screen needs no outline): the 121 points of the comet's ellipse, as the reference map draws it. `q` is the aspect's `perihelie` in orbit units, at least 0,01 and at most the comet's `orbite` (missing or not a number: `min(1, orbite)`); the aphelion `Q` is `max(4 × transitionU, 1,01 × q)`, so the eccentricity is `e = (Q − q) / (Q + q)` and `p = q (1 + e)`; the distance to the star at the true anomaly `ν` is `r(ν) = p / (1 + e cos ν)` in orbit units, taken to the world by `rayonOrbite` (linearly round a companion, `rayonAutourCompagne`), the star at a focus and the perihelion at `ν = 0`. The comet's own `orbite` fixes its anomaly `ν₀ = acos(clamp((p / orbite − 1) / e, −1, 1))`, signed by the aspect's `sens` (`−1` when negative, else `+1`), its `heure` (12 at the top, clockwise, B-91) fixes the bearing of the perihelion `ω = heure / 12 · 2π − ν₀`; the point of anomaly `ν` is at the bearing `ω + ν`. The points sample `ν` evenly from `−νmax` to `+νmax` where `r(νmax) = transitionU + 1,2`: the part of the ellipse within a little more than the transition. The comet is on its line by construction. All pure, tested on literal values (the point of anomaly 0 at `q` from the star; the sum of the distances to both foci constant; `sens` −1 gives the mirror image).

## Rejected options

an eccentricity read from the settings (no such key; the catalogue is `-aspects-socle`'s); a closed ellipse drawn to its aphelion (far beyond the transition: the fit of the map would follow it).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
