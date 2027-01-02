# AD-suggestion-comptes-3 — Routes beside the add routes, same guards

## Status

In force.

## Context

The suggestion belongs to the add forms.

## Decision

`GET /api/univers/:id/comptes?q=` (guarded scope, `routes/univers.ts`), `GET /api/instance/univers/:id/comptes?q=` and `GET /api/instance/systemes/:sid/comptes?q=` (`routes/instance.ts`) answer `{comptes: [{compteId, nom}]}`. They are not in the import scope, not an assistant tool and not in the MCP door.

## Consequences

The system's own door `/api/systemes/…` is untouched.
