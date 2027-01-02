# AD-socle-10 — A trap of the socle is a test of the script

## Status

In force.

## Context

Each promised outcome of the socle needs a test.

## Decision

`src/scripts-tests/socle-*.test.ts` build small repositories in a temporary folder (files and a `git` history), call the pure `choisirSocle` and the CLI, and prove seven outcomes: one module touched gives the tests that reach it and not the whole suite; one harness file or unplaced path touched gives every screen test, one common file its own tests and the witnesses (AD-temoin-1); an unreached documentation path gives no test; a test read through a literal path is chosen; a non-literal read chooses the test for a non-documentation change; a list given to `--jouer` gives a report holding those files only; an empty list gives `1..0` and exit 0.

## Consequences

The `--jouer` outcomes have their own test; no test of the choice plays `--jouer`.
