# AD-agents-2 — One nested-turn function, injected into the catalogue

## Status

In force.

## Context

`catalogueDe` must not know a transport, and the nested turn must not duplicate the orchestration of `repondre`.

## Decision

`services/assistant/agents.ts` exports `demanderAgent(db, ctx, nom, demande, deps)`, `ctx` being `{compteId, universId, audience}`. `repondre` builds the nested runner from its own `deps` (transport, image engine, `signal`, deadline) and passes it to `catalogueDe` as `options.agent`; `catalogueDe` adds `demander_a_agent` only when `porte` is `'assistant'`, `options.agent` is given and `elementsActifs` holds an agent, so the MCP door and a call without a runner never carry it. Event collection and the deadline are one internal function (`jouerTour`) used by the outer and the nested turn.
