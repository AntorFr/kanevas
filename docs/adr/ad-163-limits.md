# AD-163 — Limits

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/cadre.md`; this record keeps the detail and the options that were rejected.

## Decision

Map ≤ 200 × 200 cells, ≤ 5 000 elements and ≤ 2 MB document, ≤ 20 layers, ≤ 200 tokens, ≤ 5 000 assets per universe, ≤ 25 MB per asset file (library rule), ≤ 20 lines per batch, ≤ 8 reference images, art direction ≤ 5 000 chars. Checked in the core and answered with fixed codes (`carte_pleine`, …).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
