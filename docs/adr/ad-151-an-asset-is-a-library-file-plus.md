# AD-151 — An asset is a library file plus a row

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/assets.md`; this record keeps the detail and the options that were rejected.

## Decision

`ajouterFichier` (AD-117) stores the bytes; `bm_assets` adds what a map must know. The type is sniffed (`typeParSignature`); only images are assets; SVG is refused (script risk, AD-66). Visibility `mj` makes the asset GM-only.

## Rejected options

a second store for asset bytes (two upload paths, AD-65 forbids).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
