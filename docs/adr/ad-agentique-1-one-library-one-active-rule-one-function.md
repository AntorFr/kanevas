# AD-agentique-1 — One library, one active rule, one function

## Status

In force.

## Context

The prompt builder, the catalogue and the screen must agree on what is active in a universe.

## Decision

`elementsActifs(db, universId, audience)` in `services/assistant/elements.ts` is the only place that decides it, from four sources re-read at each call and never stored: the delivered global elements; the added ones with `global = 1`; the delivered ones a tool brings, for the tools activated in the universe (`resoudreOutil(...).active`, the activation only, as `catalogueDe` reads `modulesActifs()`); the added ones imported in the universe or in the game system it is attached to (`univers.systeme_id`). Each import carries `visibilite` = `tous` or `mj`. An element active for everyone is a global one, a delivered one a tool brings, or an import `tous`; an import `mj` is active for the GMs of the universe only. The `audience` is `{mj: boolean}`, read by the caller from `membres`, never an account. An element reached by two imports takes the wider one (`tous`). A player's assistant never receives an `mj` element: not in the prompt, not through `lire_skill`, not through `demander_a_agent`; the name is `introuvable`. The screen's « Actif dans » is the inverse read of the same sources (`ouEstActif`).

## Rejected options

A `:::mj` block inside an element (the visibility is the import's, in one place); a materialised table (element, universe), which drifts when a system is attached, detached or deleted; a per-role activation.

## Consequences

To keep an element from the players the administrator imports it `mj`; he does not make it global.
