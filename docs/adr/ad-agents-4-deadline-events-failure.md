# AD-agents-4 — Deadline, events, failure

## Status

In force.

## Context

A nested turn must not cost without bound, leak through an error, or hide its writes.

## Decision

`demander_a_agent` is a `horsDelai` tool of the outer turn (its time is not counted there, as for images, AD-90) and the nested turn has its own deadline of 120 seconds, lowered by tests through `deps.delaiAgentMs`, and receives the outer `signal`. The success result may carry `evenements`; the outer collector adds each of them, in order, to the answer's events. On any failure of the nested turn (transport error, deadline, abort) the tool answers `{ok:false, erreur: "L'agent n'a pas répondu."}`: a fixed message, no code, no cause. The writes the nested turn already made stay (each service call is atomic) and no event is returned for them. A refusal inside the nested turn is the agent's business and does not fail the call.
