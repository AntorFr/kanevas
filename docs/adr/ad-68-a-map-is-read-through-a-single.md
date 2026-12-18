# AD-68 — A map is read through a single function

## Status

In force.

## Context

Binds: `lireCarte`, E-10, E-11, E-3, AD-22, AD-38, AD-39, AD-64.

Prevents: a second read of a map that filters differently; a browser that filters; a count or a marker of what is missing.

## Decision

`lireCarte(compte, mode, carteId)` returns the map, its elements and, for a graph, its links, already filtered for that reader; the browser filters nothing. A map can be read if the account is a GM outside Player mode, or if the map is visible; otherwise the address answers 404, like an unknown address (AD-22). An element is returned only if its sheet is readable (AD-38); a link only if its relation is readable (AD-64) and both of its ends are returned. No response carries a count or a marker of what is missing. A GM in Player mode on a map that is not visible does not get a 404: the screen says a player would not see it (403 `mode_joueur`, AD-39).

## Consequences

The rule is written in the page of the maps. Writes are separate: a caller who cannot read the map gets `introuvable`, a reader who may not write gets `refuse`.
