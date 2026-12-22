# AD-154 — A map is one versioned JSON document

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/cadre.md`; this record keeps the detail and the options that were rejected.

## Decision

`bm_cartes.document`, ≤ 2 MB, replaced by command batches with `version` (optimistic, `conflit` / « Recharger »), like sections (AD-59). Commands are sent as batches (autosave ~1 s), the server applies them with the core and rejects an invalid one whole.

## Rejected options

normalised tables per floor / wall / element (hundreds of rows per edit, the core would need SQL); CRDT (single GM writer; overkill). **The table state is separate** (`bm_tables`): it changes at the pace of play, the document at the pace of preparation.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
