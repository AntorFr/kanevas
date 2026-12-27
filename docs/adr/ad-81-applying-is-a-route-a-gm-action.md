# AD-81 — Applying is a route, a GM action

## Status

In force.

## Context

Applying a proposal is a write that only its requester may do.

## Decision

`GET /api/univers/:id/propositions/:pid` returns the proposal, the current section and `etat`: `appliquee` as soon as `appliquee_le` is set, otherwise `perimee` if the section's `version` no longer equals `version_origine`, otherwise `en_attente`. `POST …/appliquer` calls the existing section write function (AD-2, AD-59) with `version_origine` and marks `appliquee_le` in the same transaction: if the section changed, 409 `section_modifiee` and nothing is written; if already applied, 409 `proposition_appliquee`. `POST …/abandonner` deletes the proposal; abandoning an applied one answers the same conflict. Guards are those of a GM writing the section; any other account, a removed GM or another universe gets 404.

## Rejected options

Applying without comparing versions (it would overwrite an edit); merging the two texts (no safe way without interpretation).
