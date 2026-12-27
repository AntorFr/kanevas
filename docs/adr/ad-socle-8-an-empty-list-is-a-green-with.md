# AD-socle-8 — An empty list is a green with no test

## Status

In force.

## Context

A change that reaches no test must still be typechecked.

## Decision

With the list file empty (or only empty lines), `jouer` runs `build:wasm` and `typecheck` (a type error is red whatever the list), skips `build` and Playwright, writes `TAP version 13` then `1..0` to `resultats.tap` and exits 0.

## Consequences

A documentation-only change is proved in a minute.
