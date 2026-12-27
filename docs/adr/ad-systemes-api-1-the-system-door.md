# AD-systemes-api-1 — The system door: the routes, the hook, the guard

## Status

In force.

## Context

A key must reach a system through one listed path and one guard.

## Decision

Routes under `/api/v1/systemes/:sid` only, in `routes/import-systemes.ts`, `:sid` digits only, `config.portee: 'contenu'`. Set: `GET` of the system, `GET|POST …/fiches`, `GET|PATCH|DELETE …/fiches/:fid`, `PUT|DELETE …/fiches/:fid/sections/:scle`; relations, files, maps, export, history, tools and batches are not registered (`?lot=` is a 400 `invalide`). Each handler calls the same service as the session route with `{compteId}` and origin `import`. The hook of `routes/import.ts` has a second branch for `:sid`, setting `request.jeton` with `systemeId` and `niveau` and no `universId`.

## Rejected options

A second token guard; a key reaching a system through an unlisted path.

## Consequences

Ties `routes/import.ts`, `services/jetons.ts`.
