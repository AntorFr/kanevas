# AD-ciel-4 — The `voile` rides with `lireInterieur`, under the guard of the system, and with nothing else

## Status

In force.

## Context

Binds: B-115, AD-rendu-9, AD-masquer-1, AD-rendu-2.

Prevents: a tint that reveals a system the reader may not read, a second read of the column, a tint read in the browser from another route.

## Decision

`InterieurVue` (`src/services/swn/interieur.ts`) and `InterieurSysteme` (`frontend/src/outils/swn/galaxie/types.ts`) gain `voile: string | null`: the `swn_systemes.voile` of the system **in the same query that already reads `nom` and `transition`** (a defined system), `null` for a drawn one; it is read after `systemeLisible`, so a system the reader may not read answers the `introuvable` it already answers and carries nothing; no role-dependent value (a Player, a GM and a GM in Player mode read the same `voile`); a stored value that is not `#rrggbb` leaves the service as `null` (the column is validated by its writers; the read does not trust it). The answers of the other reads of `lireInterieur` (`sansJetons`, `ouvrirEcriture`) keep it. `lireInterieur` is the only read of the column in this slice: the source-scan test of AD-masquer-1 names `secret`, not `voile`, and stays as it is.

## Rejected options

a route `…/voile` (a second door to guard); carrying the `voile` in `lireBlocsGeneres` (a galaxy read: it is the galaxy's own veils, `-galaxie-fond`).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
