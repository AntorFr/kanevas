# AD-masquer-1 — One predicate decides if a system is readable, and every read uses it

## Status

In force.

## Context

Binds: B-97, AD-150, the galaxy read, `lireSysteme`, the search, the illustrations (AD-142), the future tools.

Prevents: one read path (a route, a search, an illustration, a link) forgetting the hidden state of a system.

## Decision

[`kanevas-carte-spatiale-masquer`] `services/swn/` exposes a single function `systemeLisible(db, acteur, systemeId)` (GM outside Player mode: always; otherwise `NOT secret`) and its SQL twin for lists; the galaxy read, the route read (both ends), the search, `lireSysteme`, the illustration route and the link readers go through it, and none re-states the condition. A hidden system answers `introuvable`, the same answer as an unknown id, for every route and for a GM in Player mode (no distinct code, message or timing-sensitive count). Hiding a drawn system is the anchoring write of `-edition` with `secret` set, in one transaction (nothing half-anchored). A test scans `src/services/` for the column `swn_systemes.secret` (and, once `-elements` lands, `swn_elements.secret`, which it reads through the same predicate for a system) outside `systemeLisible` and its SQL twin; the exceptions, listed in the test by whole file, are six: `lisibilite.ts` itself; `ecriture-systeme.ts` (the write, and `etatMasque`, the GM's own state read for the badge and the switch, GM outside Player mode only); `ecriture-carte.ts`, `import-galaxie.ts` and `document-source.ts` (writes, comparisons and the source document, all GM level); `galaxies.ts` (row types, trial galaxies, the zones' filter).

## Rejected options

a filter in each route (the leak that AD-150 names); hiding at the galaxy read only (the address and the search would still answer).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
