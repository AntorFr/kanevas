# AD-systemes-api-2 — The access of a key on a system

## Status

In force.

## Context

The effective access must follow the account's right at each request.

## Decision

`niveauSysteme(db, jeton, systemeId)` returns `{niveau: 'lecture'|'ecriture'|'aucun', droit: 'mj'|'lecteur'|null}` from the token's row (no « tous » for a system) and the account's right now. `aucun` or no right is the 404 of AD-22; a write by a `lecture` token is 403 `lecture_seule`; an `ecriture` token of a mere reader reaches the service and gets 403 `refuse`. The universe's door stays unchanged and separate (elements at player level, read by id only; export and history never carry an element).

## Consequences

Ties `services/jetons.ts`, `services/droits.ts`.
