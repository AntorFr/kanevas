# AD-systemes-api-4 — The migration and its proof

## Status

In force.

## Context

`jetons_systemes` is a new table.

## Decision

One migration creates `jetons_systemes`, numbered at the merge (AD-51), moving no data; `db.ts` needs no special header. A rise test (`src/db/migration-jetons-systemes.test.ts`) plays it on a base of the previous schema. A source-scan test fails on any `jetons_systemes` outside `services/jetons.ts`.

## Consequences

See `docs/systemes/systemes-jeu.md` and the page of its topic.
