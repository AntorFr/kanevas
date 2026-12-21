# AD-recherche-1 — `origine` is read from the resolution of the customisation, never recomputed

## Status

In force.

## Context

The rows of a list must say where each sheet comes from.

## Decision

`listerFiches` already knows whether a row is an element of the attached system, a copy or a sheet of the universe; it names it `origine: 'systeme' | 'univers' | 'surcharge'`, with `systeme: {id, nom}` on `systeme` and `surcharge` rows only. The option `origine` (`tous` default, `univers`) is a condition of the same query, never a second function nor a filter on the page already read. Anything else is `invalide`.

## Rejected options

The browser hiding rows (an empty page with a cursor; AD-63 forbids it); a `systeme` value of `origine` for the copy (a customised element counts as the universe's own, B-117).

## Consequences

Details AD-154; no storage, migration or route.
