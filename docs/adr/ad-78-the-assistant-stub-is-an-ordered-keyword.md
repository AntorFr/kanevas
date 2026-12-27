# AD-78 — The assistant stub is an ordered keyword script

## Status

In force.

## Context

The assistant must be playable and testable without a model or a secret.

## Decision

The stub adapter (`services/assistant/bouchon.ts`) applies the first matching rule, which calls the caller's real catalogue tools and builds its answer from their results. Rules: propose a section update from a report (AD-80); read a section; append a paragraph; search and read sheets; generate a portrait (AD-89); simulate an image failure for a portrait request containing « échec »; simulate a transport error for « échec »; ask an agent (AD-agents-5). An unmatched request answers `HORS_SCRIPT`. A matched rule whose tool is absent refuses without writing. Sheet creation calls the GM tool `creer_fiche` (AD-126); the scenario rule first searches the adventure parent by exact title.

## Consequences

The tool filter is observable through the stub: a request for a tool the caller lacks answers that it is not available.
