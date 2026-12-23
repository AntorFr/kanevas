# AD-battlemap-generation-8 — Prepared batches

## Status

In force.

## Context

Decision of the battlemap tool about batch generation of assets with the image engine. The rule it sets is stated in `docs/systemes/battlemap/generation.md`; this record keeps the detail and the options that were rejected.

## Decision

The state `prepare` exists for E-27 to show it: the table accepts a `prepare` batch from `PUT /` too (the GM's list is saved as `prepare` while he edits it, so a reload keeps it) and a test seeds one directly; the assistant's creation of such a batch (`bm_lancer_lot`, « Préparé » badge) is the assistant's. Only « Lancer le lot » moves it to `en_cours`.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
