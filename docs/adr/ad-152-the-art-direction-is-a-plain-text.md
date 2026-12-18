# AD-152 — The art direction is a plain text and files, written by the GM or on his request

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/assets.md`; this record keeps the detail and the options that were rejected.

## Decision

The assistant tool writes it under the GM guard, keeps `texte_precedent`, and returns an `evenement` for « Annuler » (AD-76).

## Rejected options

proposals (AD-79) — a proposal is for a section others read; here one GM owns one text.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
