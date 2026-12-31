# AD-gestes-ecran-2 — The list of known gaps is closed, an exception has a kind and a reason

## Status

In force.

## Context

The census finds gestures with no token door, and filling them is decided one by one. The test must be green with these gaps, and still refuse a new route that has none. If « missing » were enough to pass, every new route would be written « missing ».

## Decision

- The gaps found at the census are listed in the test (`MANQUES_CONNUS`), equal to the `missing` lines both ways. The list only shrinks: a new route takes a door or an exception.
- An exception has one of five kinds (`session`, `no-write`, `decision`, `stub`, `awaited`) and a reason. `decision` cites the identifier of what was decided, or the page that states the rule when it has none; `awaited` names the planned feature that brings the door, so that an epic whose screens land before its MCP tools is not blocked.
- A partial door is a gap: the line says what is out of reach and the nearest door.

## Rejected options

- **A maximum number of gaps**: filling one would let a new one in unseen.
- **Accepting « missing » with a reason**: it is an exception with no decision behind it.
- **A free reason with no kind**: « not needed » would be enough.

## Consequences

- Adding to `MANQUES_CONNUS` is a visible change to a closed list, which a review refuses.
- An `awaited` line becomes `door` in the feature it names; nothing but the review of that feature checks it.
