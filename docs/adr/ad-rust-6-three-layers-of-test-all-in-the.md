# AD-rust-6 — Three layers of test, all in the attested suite

## Status

In force.

## Context

A Rust value must be the same in the crate, on the server and in the browser.

## Decision

(1) `cargo test --workspace --locked` natively: `src/wasm/cargo.test.ts` runs it once and declares one `node:test` test per Rust test it reports, so each Rust test is its own line of `resultats.tap`; a Rust failure shows by name and a build error fails the file. (2) `src/wasm/exemple.test.ts`: the module loaded by the server loader returns the pinned values. (3) A browser test in the Playwright harness (`src/e2e/`) loads the proof page in Chromium and reads the same pinned values. The pinned values are computed once by the Rust test and copied as literals in the two JS tests; a mismatch on any side fails that side.

## Consequences

Layer 3 needs Playwright and Chromium, like every screen test of the repository.
