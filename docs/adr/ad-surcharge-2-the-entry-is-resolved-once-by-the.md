# AD-surcharge-2 — The entry is resolved once, by the original's id, in `services/droits.ts`

## Status

In force.

## Context

Within a universe an element and its customisation are one entry (B-116).

## Decision

`copiesDeUnivers(db, universId, originalIds)` returns the `{original → copy}` map. `listerFiches` drops an original whose copy exists and lists the copy with `origine: 'surcharge'`; `lireFiche` with the original's id returns the copy's view; `resolveurLiens` substitutes the copy in one query. The browser substitutes nothing.

## Rejected options

A join on every read; storing links to the copy under the original's id (a link keeps the id it was written with; a link to a reverted copy reads as a deleted sheet, said in the confirmation).

## Consequences

Binds AD-153, AD-116, AD-100, AD-154.
