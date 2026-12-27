# AD-165 — Testing

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/cadre.md`; this record keeps the detail and the options that were rejected.

## Decision

Core: native `cargo test` (commands, undo = inverse, filter, limits, fixtures shared with TS). Wasm: the same fixtures through the loader on both sides (browser build via the socle's test, server in `node --test`). Services: temp database, role matrix, secrets search (AD-156). Live play: two clients on a test server, a move seen by the other within the poll bound. Screens: captures in both themes at 1440 / 768 / 390 px; the editor and the display on a fixed fixture.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
