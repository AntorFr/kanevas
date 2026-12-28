# AD-zonesroutes-1 — `affichage_defaut` is one more field of the existing zone doors, and nothing else

## Status

In force.

## Context

Binds: B-118, AD-rendu-2, T-5, T-9, AD-masquer-1.

Prevents: a route of its own, a Player who can write it, a zone sent only to be hidden, a replay that resets what the GM changed.

## Decision

`ZoneVue` (`lecture-carte.ts`, the blocks read and `lireZone`) gains `affichage_defaut: boolean`, carried by every reader of the zone and by no other (a zone the reader does not read is not sent at all, so neither is its switch). `dessinerZone` accepts it (default `true`) and `modifierZone` changes it, both through `boolValide('affichage_defaut', …)` (`invalide` with `champ: 'affichage_defaut'` for anything but a boolean) and the existing GM guard (`exigerEcritureGalaxie`: a Player is refused as for any zone write); a change bumps the zone's `version` (T-2) like any other field. The import of zones (T-9) takes the optional key `affichage_defaut`: given, it is written and compared (a replay with the same value reports « inchangée », with another it modifies the row); **absent, a new zone gets `true` and an existing one keeps what it has** (the import never overwrites what the GM changed, AD-atlas-3). It is read by no filter of the services: the lists of routes, the search and the systems of a hidden zone are those of every zone (B-118).

## Rejected options

a route `PATCH …/zones/:cle/affichage` (a second door for the same row); filtering hidden zones in `lireBlocsGeneres` (the GM could no longer choose « all » without a second read, and a hidden zone would look like a missing one).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
