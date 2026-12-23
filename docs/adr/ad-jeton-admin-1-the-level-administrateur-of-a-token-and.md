# AD-jeton-admin-1 — The level « Administrateur » of a token and the guard of `/api/v1/instance`

Status: in force; refines AD-9, AD-86, AD-144, AD-jetons-1, AD-jeton-unique-1.

## Context

A script or an agent must administer the instance without a browser. The instance admin is an Authelia group of the session (AD-9) and a token carries no group, so « the account is still the admin » needs one stored fact.

## Decision

- `comptes.admin_vu_le` is written by `ouvrirSession` at **every** sign-in (the time when the groups contain `parents`, else `NULL`) and read only by `estAdministrateurJeton(db, compteId, maintenant)`: true when the stamp is not null and younger than `SESSION_MAX_AGE_S`. A session route keeps reading the cookie's groups, never the stamp.
- `niveauEffectif` of a token of level `administrateur` is `ecriture` on what the account reads.
- Such a token is created only by a **session** whose groups contain `parents`, only « tous » with no system (otherwise 403 `niveau_insuffisant`); changing its accesses to chosen universes drops the level to `ecriture`.
- **The guard** lives in the hook of the import scope, once: a route registered through `app.routesInstance(scope => …)` with `config: { portee: 'instance' }` is open to any valid token at the scope step, then answers 403 `{ code: 'niveau_insuffisant' }` unless the token is `tous`, of level `administrateur`, and `estAdministrateurJeton` holds at `app.horloge()`. When it holds, `request.jeton` is the token (its `compteId` is the handler's actor) and no universe is checked. An invalid token is the usual 401.
- The MCP door reads the level on `jeton.niveauTous` with `estAdministrateurJeton`, never a second guard.

## Rejected options

- A guard of each route family's own: two guards that drift.
- A probe route left under `/api/v1/instance`: tests register theirs through `routesInstance`.

## Consequences

An ex-admin's token falls back to « Lecture + écriture » and reads « inactif ». See `docs/systemes/api/jetons.md`.
