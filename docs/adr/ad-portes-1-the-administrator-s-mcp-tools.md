# AD-portes-1 — The administrator's MCP tools: bare `/mcp`, one condition, read on the token

## Status

In force.

## Context

The library is the instance's; an administrator who reads no universe must reach it.

## Decision

The seven tools (`outils-agentique-mcp.ts`) are added to the catalogue of bare `/mcp`, beside `lister_univers`, when the verified token has `niveauTous === 'administrateur'` and `estAdministrateurJeton(db, compteId, now)` is true, both read at each request. They are not on `/mcp/:univers`, not in `catalogueDe`, never in the assistant. For any other token the names are not in the list, so a call by name falls in the door's « Introuvable. » branch, byte for byte like an unregistered tool, never `lecture_seule`.

## Rejected options

The tools on `/mcp/:univers` (a universe address would leak the library, and an administrator reading no universe could not reach them); a second address `/mcp/instance` (a second admin door); reading the level from a header or a parameter.
