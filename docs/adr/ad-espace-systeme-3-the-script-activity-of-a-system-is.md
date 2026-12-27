# AD-espace-systeme-3 — The script activity of a system is a read of `historique`

## Status

In force.

## Context

E-40 shows what scripts wrote on a system.

## Decision

`GET /api/systemes/:sid/activite-api` (`activiteApiSysteme` in `services/historique.ts`, the sole reader of `historique`; GM of the system, `introuvable` otherwise) returns the 50 latest lines of origin `import` and `mcp` over 90 days, with the author and the token's name. No `relation` line, no migration.

## Rejected options

Opening batches for system writes (`lots_import` belongs to a universe: it would need a space of its own and a new import contract, for a screen that only reads). Renewed if a script ever needs a batch report on a system.

## Consequences

Scripts on a system leave no batch (`lotId = null`).
