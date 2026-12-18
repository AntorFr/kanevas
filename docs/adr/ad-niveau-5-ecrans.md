# AD-niveau-5 — `ecrans:` plays the screen tests of the touched screens, `fiche:` the suite minus the others

## Status

In force.

## Context

Between the local level and the whole suite, the chain needs two levels that follow the change.

## Decision

`ecrans:` plays the screen tests of the touched screens (and the changed screen test files), after the `build:wasm` and `build` they need, and no other test. `fiche:` plays the suite (`typecheck`, `build`, every off-screen test) plus the same screen tests; the screen tests of the untouched screens are not launched. Both write `resultats.tap` in the suite's test names and both list what they chose (`--liste`, no run), so a choice can be read without playing it. A screen test that is chosen and skipped is red, not retried.

## Rejected options

Skipping a screen test instead of not launching it (a skipped test turns the level red).

## Consequences

Durations are measured and written in the README beside the suite's.
