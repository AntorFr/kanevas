# AD-niveau-6 — `rejouer:` stands alone in a fresh extraction

## Status

In force.

## Context

The chain replays a carried red or a correction's tests in an extraction that holds nothing built.

## Decision

`rejouer:` runs after the declared `installation:` (AD-installation-1). It keeps no state between two passes in a git-ignored file and never decides from the mere existence of `dist/` or `dist/wasm` (a leftover is a stale build). It builds what the files it replays need, installs Playwright and Chromium as `tests-attestes.mjs` does when a screen test is replayed, and takes a fresh startup lock. It replays every named test with its file (neighbours included), under the suite's names, and with `--rapport <file>` (`rejouer:` passes `--rapport resultats.tap`, the `rapport:` the chain reads after it) writes their TAP there, removed first so that a report of an earlier run is never read as the replay's. Without the option it writes no file, so a test of the suite that runs the script from the root never erases the suite's own `resultats.tap`.

## Consequences

A name that no file declares as a literal test title makes the command exit non-zero.
