# AD-edition-4 — Two coordinate systems, accepted as input, stored as one

## Status

In force.

## Context

Binds: B-91, AD-143.

Prevents: a screen and a service disagreeing on where a point is, a second stored position.

## Decision

the stored position is always `(orbite, heure)`. A write accepts instead of both either `plan: {x, y}` (the plane of the map, in orbit units, 12 at the top: `plan_vers_orbite_heure`, the inverse of `orbite_heure_vers_plan`, core) or `galactique: {q, r}` (a point of the galactic grid, real; the system is at its own `(q, r)`): the offset `(q − q0, r − r0)` goes to the plane by the hexagon axes of AD-143 and is scaled so that the centre of an adjacent hexagon falls on the transition circle of the system (`transition` or `transition_defaut`), the very circle where E-23 draws the exits — `galactique_vers_orbite_heure(dq, dr, rayon)` in the core, proven against `heure_vers_voisin` on the six neighbours. A moon takes neither: its place is around its planet, so `plan` or `galactique` on a moon is `invalide` (`champ`, « orbite et heure seules »). Exactly one form per call; two forms, or one form with a half pair, are `invalide` (`champ`). The service converts, then validates the result as `orbite` / `heure` (a point further than 1 000 is `orbite_invalide`). The response always returns the stored `orbite` and `heure`, so the form can show the other system's values; the form shows the three (« Orbite · heure », « Plan x, y », « Hexagone q, r ») for the selected body, and typing in one rewrites the others by the core, never by the screen. The conversions are tested round trip on the fixtures of `-etoiles`.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
