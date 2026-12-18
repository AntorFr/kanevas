# AD-battlemap-editeur-9 — Tests (AD-165)

## Status

In force.

## Context

Decision of the battlemap tool about the composed-map editor and the Rust core `battlemap-core`. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

Shared fixtures `battlemap-core/tests/fixtures/*.json` (a document, a command batch, the expected result, the expected filtered document) are played by `cargo test` and by a Node test that loads the Wasm; a source-scan test fails if `src/` or `frontend/src/` contains a second implementation of a rule (a limit constant or a hit-test) outside the core's generated types.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
