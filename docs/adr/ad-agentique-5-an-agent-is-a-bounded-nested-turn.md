# AD-agentique-5 — An agent is a bounded nested turn

## Status

In force.

## Context

An agent must not be a way to more rights, a loop or an unbounded cost.

## Decision

`demander_a_agent` runs one nested turn in the same process: the system text is the delivered base instruction plus the agent's body; the history is empty; the message is `demande`; the catalogue is the caller's own catalogue filtered to the names in the agent's `outils`, minus `demander_a_agent` and `lire_skill` (depth one, no recursion); same transport and availability (AD-77). A tool the caller does not have is absent whatever the agent lists. The events of the writes it made return to the outer turn (AD-76). A failure or a 120-second deadline answers the fixed message « L'agent n'a pas répondu. » with no cause (AD-agentique-9).

## Rejected options

An agent holding the administrator's or any wider catalogue (an agent is a prompt plus a subset, never a role); recursion of agents (cost, loops).
