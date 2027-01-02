# AD-suggestion-comptes-1 — One service function, `suggererComptes`

## Status

In force.

## Context

The three forms that add an account by its identifier are blind: a typo shows only in the refusal.

## Decision

`suggererComptes(db, acteur, cible, prefixe)` in `services/comptes.ts` is the only read of `comptes` for a suggestion. `cible` is `{univers: id}` (guard `exigerMJ`, from E-4), `{instance: universId}` (guard `exigerAdmin`, from E-5) or `{systeme: id}` (guard `exigerAdminDeSysteme`, shared with `ajouterMJSysteme`, E-15): the target names the guard, the function never infers it from the caller. The admin flag is not read there: the route passes `acteur.admin` from the session. It returns `{compteId, nom}` objects only (no date; `nom` is the displayed name), at most 8, ordered by displayed name, whose login or displayed name starts with the prefix (never the mail, unless it is the displayed name, AD-connexion-7; case-insensitive for unaccented letters; `%`, `_` and `\` escaped, never concatenated), minus the accounts already members of the target's space (for a system, its GMs). An empty or blank prefix returns `[]` without reading.

## Consequences

No SQL in a route (AD-2).
