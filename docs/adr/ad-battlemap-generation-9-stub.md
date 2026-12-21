# AD-battlemap-generation-9 — Stub

## Status

In force.

## Context

Decision of the battlemap tool about batch generation of assets with the image engine. The rule it sets is stated in `docs/systemes/battlemap/generation.md`; this record keeps the detail and the options that were rejected.

## Decision

With `KANEVAS_STUB=1` the generator is the `bouchon` adapter (a description containing « échec » raises, AD-88): a line named « échec » shows « Échec » and « Réessayer », which is how the browser tests reach every state; the seed adds no batch. The stub image is opaque: the keying step runs on it and, finding no uniform background to remove, leaves it opaque and square — the tests of the keying itself use fixtures, never the stub.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
