# AD-mcp-sj-4 — Proof of the system tools

## Status

In force.

## Context

The tools must stay a composition of services.

## Decision

`src/services/assistant/outils-systeme.ts` holds the ten tools and imports no `better-sqlite3`, no `db.prepare`; a source-scan test fails on SQL, on `jetons_systemes` and on a `systemeId` parameter in any `schema` of the file. Tests: the catalogue per (door, role in the universe, role in the system, token level, row or none), a level lowered between two requests, a call by name of a hidden tool, and the same copy as the routes by `personnaliser_fiche`.

## Consequences

See `docs/systemes/systemes-jeu.md` and the page of its topic.
