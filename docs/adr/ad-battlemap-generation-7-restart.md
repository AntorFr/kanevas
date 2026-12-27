# AD-battlemap-generation-7 — Restart

## Status

In force.

## Context

Decision of the battlemap tool about batch generation of assets with the image engine. The rule it sets is stated in `docs/systemes/battlemap/generation.md`; this record keeps the detail and the options that were rejected.

## Decision

At startup (after the migrations, `db.ts` has run) a service function `interrompreLotsEnCours` marks `attente` and `en_cours` lines of `en_cours` batches `interrompu`; nothing starts by itself (the codex adapter cleans its own scratch directory, AD-90). A batch with at least one `interrompu` line shows « Reprendre ».

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
