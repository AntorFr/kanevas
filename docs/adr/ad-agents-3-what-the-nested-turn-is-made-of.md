# AD-agents-3 — What the nested turn is made of

## Status

In force.

## Context

An agent must never hold more than its caller.

## Decision

The agent is looked up by `nom` (case-insensitive) among the elements active for the caller's audience, kind `agent`; an unknown name, a skill's name, a name imported elsewhere and a name imported `mj` when the caller is a player answer the same `{ok:false, erreur: 'Introuvable.'}`. The nested request: `systeme` is the `base` instruction, a blank line and the agent's body; `historique` is empty; `message` is `demande` (1 to 2,000 characters); `outils` is the caller's own catalogue, with no `options.agent`, filtered to the names in the agent's `outils` (in the caller's order), minus `lire_skill` and `demander_a_agent` even if listed. A listed name the caller's catalogue lacks is dropped silently. No instruction, skill or agent list is composed into the nested text.
