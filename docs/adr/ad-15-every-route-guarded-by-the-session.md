# AD-15 — Every route is guarded by the session

## Status

In force. Amended by AD-seance-5 for the animated displays of the session; the sign-in page `/connexion` is public too when two providers are configured (AD-connexion-2).

## Context

A forgotten guard would serve content to anyone.

## Decision

Every route is behind the signed session cookie except `/healthz`, the sign-in routes (`/api/auth/*`), the seven brand files (AD-135), the token scopes (`/api/import/v1/*`, `/api/v1/*`, `/mcp`, which accept only a Bearer token and ignore the cookie) and, in stub mode, `/connexion-bouchon`. Under `/api` a missing session answers 401; elsewhere it redirects to sign-in (to the account selection in stub mode). Routes needing a session are registered in the guarded scope of `registerSessionRoutes`.

## Consequences

A new route is guarded by default; a public one is an explicit, listed exception.
