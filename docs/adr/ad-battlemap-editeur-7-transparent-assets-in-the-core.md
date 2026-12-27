# AD-battlemap-editeur-7 — Transparent assets in the core

## Status

In force.

## Context

Decision of the battlemap tool about the composed-map editor and the Rust core `battlemap-core`. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

`battlemap-core` exposes `alphaPng(bytes)` (reads the colour type and, if needed, the tRNS / alpha channel of a PNG — no decoder beyond the header and the pixel scan) and `detourerFondUni(bytes)` (the edge-flood removal of a plain background, AD-158); the generation tool calls them from the server through `coeur.ts`; the tool ships and tests them (a fixture PNG with and without alpha) but nothing calls them yet.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
