# AD-portes-2 — The twin routes: the same handlers, mounted twice

## Status

In force.

## Context

The session routes and the token routes must not carry two sets of rules.

## Decision

`/api/instance/agentique/…` (session, `parents` group, AD-86) and `/api/v1/instance/agentique/…` call one set of handlers (`enregistrerElementsAgentiques(scope, prefixe)` in `routes/instance-agentique.ts`), which call `services/assistant/elements.ts` and carry no rule. A handler's refusal has the same HTTP status and `code` on both; the guards' refusals differ: `introuvable` for a session that is not the administrator's, 403 `niveau_insuffisant` for a token of another level. The tools call the same service functions, not the routes.

## Rejected options

A second guard for the library; handlers copied per door.
