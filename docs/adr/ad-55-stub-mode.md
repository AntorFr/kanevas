# AD-55 — Stub mode

## Status

In force.

## Context

Tests, the chain's pods and acceptance need the whole application without any secret.

## Decision

`KANEVAS_STUB=1` starts Kanevas with no secret. Sign-in is a test-account selection instead of Authelia (`/connexion-bouchon`); the assistant answers through a scripted `bouchon` transport that calls the real tools; the image engine is a `bouchon` adapter returning a fixed image; the administrator's setup-token window is a fake (`scripts/faux-setup-token.mjs`). Everything else is real: database, permissions, routes, tools. A banner says so on every page, and the application refuses to start in stub mode if any `OIDC_*` variable is set. A demonstration world is seeded in a database with no universe (`src/bouchon/depart.ts`).

## Rejected options

A mocked database or mocked permissions (the tests would no longer prove the product).

## Consequences

The stub is never enabled in the deployment configuration. Tests and chain pods run in stub mode.
