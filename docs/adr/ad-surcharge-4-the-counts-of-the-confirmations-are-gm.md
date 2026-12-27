# AD-surcharge-4 — The counts of the confirmations are GM-only reads

## Status

In force.

## Context

A confirmation must say how many copies exist without naming a universe the account has no role in.

## Decision

`GET /api/systemes/:sid/fiches/:fid/copies` (a GM of the system) answers `{nbUnivers, mesUnivers: [{id, nom}]}` (names only where the account has a role); `GET /api/univers/:id` gives a GM `systeme.personnalisees`. Both are read when the dialog opens; the deletion never refuses for a copy. Not mirrored under `/api/v1`.

## Consequences

Binds B-120, E-14, E-15, AD-157.
