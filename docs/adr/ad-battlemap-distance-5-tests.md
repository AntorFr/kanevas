# AD-battlemap-distance-5 — Tests (AD-165)

## Status

In force.

## Context

Decision of the battlemap tool about remote play: a player moves her own tokens. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

The table fixtures gain player batches (owned, not owned, hidden, under the fog, outside the map, mixed with a reveal) and the expected refusal code; the secrets test also reads the bytes of the refusals and of `mesPions` and fails if the name of a hidden token appears. A live test with three clients (GM, two players): a move by one seen by the two others within the bound of the table; remote play off refuses the move and still pushes the GM's.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
