# AD-battlemap-api-6 — Not carried

## Status

In force.

## Context

Decision of the battlemap tool about the battle map by token: the same actions as the screens, reached by a script with an API token. The rule it sets is stated in `docs/systemes/battlemap/api.md`; this record keeps the detail and the options that were rejected.

## Decision

The server stream `GET …/cartes/:cid/flux` (SSE, AD-159): a script reads the table with `GET …/table` and its `version`; the stream stays the browsers'. Nothing of the stub's seed changes; the batch counters of `lots.ts` are untouched.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
