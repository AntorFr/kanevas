# AD-sorties-1 — `lireSorties` gains `distance` and `type_lien`, taken from the route it already reads

## Status

In force.

## Context

Binds: B-115, AD-carte-3, AD-rendu-4, T-4.

Prevents: a second read of routes that forgets a guard, a distance recomputed in the browser, a type given for a route the reader does not read.

## Decision

`SortieVue` becomes `{ q, r, heure, nom, distance, type_lien }`; `distance` is the route's stored `longueur` (the grid's `hex.distance`, written by `tracerRoute`, T-4: hexagons, which the screen calls « cases ») and `type_lien` its stored type (`string | null`), both read from the very row `routesLisibles` returned for that neighbour — so a private route or a neighbour no Player reads still yields **no entry**, and the origin keeps the guards of `lireInterieur` (the same `introuvable`). Nothing is added to `lireInterieur`, to the view of a route or to any other read. The pair of two systems carries at most one route (T-4), so the entry is unambiguous.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
