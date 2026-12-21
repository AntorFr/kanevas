# AD-14 — Migrations: numbered SQL files applied at startup

## Status

In force.

## Context

There is no ORM to carry the schema.

## Decision

The schema is the numbered SQL files of `src/db/migrations/`, applied in order at startup by `src/db/db.ts`; `npm run build` copies them to `dist/`. A migration whose first line is `-- migrate: sans-cles-etrangeres` runs with foreign keys off and a `foreign_key_check` before commit.

## Consequences

Opening the database is the only way the schema changes; a number is given when the slice merges (AD-51).
