# AD-jetons-1 — The token guard: one hook, a request context

Status: in force; refines AD-103, AD-144, AD-149.

## Context

Two guards drift; a token must never act with a role its account lost; a `lecture` token must never write.

## Decision

One `onRequest` hook serves both prefixes (`/api/v1/univers/:id` and `/api/import/v1/univers/:id`; the routes are registered once under both). In this order, each step ending the request:

1. `Bearer kvs_…` with a known fingerprint, not revoked, not expired; else the single 401 `jeton_invalide`.
2. `:id` resolved as a universe key or an id; unknown: 404 `introuvable`.
3. The token's access to that universe (a `jetons_univers` row, else `tous`, unless an `aucun` row); none: the same 404.
4. The account's **current** role in it; none: the same 404.
5. A method other than `GET` or `HEAD` with a `lecture` level: 403 `lecture_seule`, before any service runs.

The result is `request.jeton = {id, nom, compteId, universId, niveau}`, `universId` being that of the request (a token reaches several): the services keep their signature, and each still checks the account's rights itself. `dernier_usage_le` is written once a minute after step 1. A token without the `contenu` permission is refused at step 1 as `jeton_invalide` on the `contenu` routes. The session routes of tokens are in `routes/jetons.ts`; a foreign token or a non-admin is 404, a change of a revoked token 409 `jeton_revoque`.

## Rejected options

- One hook per prefix: two guards.
- The level stored on the request without the role: a demoted GM would keep GM rights.
- 403 for a universe the token does not reach: it would confirm the universe exists.

## Consequences

See `docs/systemes/api/jetons.md`.
