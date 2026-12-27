# AD-153 — The core owns the map model

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/cadre.md`; this record keeps the detail and the options that were rejected.

## Decision

`battlemap-core` (Rust → Wasm): the document types, the **commands** (paint floor, draw wall, reveal a room (flood fill from a cell, stopped by walls and doors), place / move / rotate / delete element, layer edits) and their inverses (undo), validation and limits (AD-163), snapping and hit-testing, and the **player filter** (AD-156). The browser draws with Canvas 2D from the document; the server runs the same functions on every write. The TypeScript side has no second implementation of a rule: types are generated from the core.

## Rejected options

the core drawing everything (the cost of a Wasm raster for no gain at 200×200 cells); rules in TS and a Rust copy (two sources of truth).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
