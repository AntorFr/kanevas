# AD-agentique-4 — Two tools, on the assistant door only

## Status

In force.

## Context

An external MCP client has its own skills; a tool must never take a universe.

## Decision

`catalogueDe` adds, for `porte: 'assistant'` and only if the universe has at least one active skill (resp. agent) for the caller's audience, `lire_skill {nom}` (the body, or « Introuvable. ») and `demander_a_agent {nom, demande}`. The name is resolved among the elements active for the caller's audience at the call, so a skill imported elsewhere, or imported « MJ uniquement » when the caller is a player, is `introuvable`. Account, universe and role are closed over; a refusal is `{ok:false, erreur}` with no event.

## Rejected options

A skill tool on the MCP door.
