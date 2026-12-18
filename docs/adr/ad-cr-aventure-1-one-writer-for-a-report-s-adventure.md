# AD-cr-aventure-1 — One writer for a report's adventure after creation

Status: in force.

## Context

A report filed under the wrong adventure must be movable without deleting and recreating it, which would break the links of other sheets.

## Decision

`changerAventureDuCompteRendu` (`services/comptes_rendus.ts`) is the only writer of a report's `campagne_id` after creation. The route (`PATCH /fiches/:fid {campagne}`, same body as `titre` and `parent`, one transaction) and the import (`assurerFiche` for `PUT`, `ecrireEnTete` for `PATCH`, inside the transaction they hold) compose it. Guards: GM outside player mode, target read by `aventureLue`, same universe. No SQL elsewhere, no `UPDATE fiches SET charge` from a caller.

## Rejected options

Delete and recreate the report: breaks the links of other sheets and loses relations. A `campagne_id` column: a migration for nothing, the payload holds it.

## Consequences

It runs inside `ecrire` (history, AD-147).
