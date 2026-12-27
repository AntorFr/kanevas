# AD-rejeu-1 — `rejouer:` plays the whole file of each named test

## Status

In force. Refines [AD-niveau-6](ad-niveau-6-rejouer.md) (« every named test with its file »).

## Context

A test can be red only because a neighbour in its file ran before it (shared state, a fixture left behind). Replayed alone with `--test-name-pattern`, it was green, and the chain blamed the red on another sheet (seen twice on 2026-12-23 on the navigation tests). The chain's contract is « replayed with its file ».

## Decision

`scripts/rejouer-tests.mjs` resolves each name to its files (`resoudre`, `cheminDeclare`; how a name is read is AD-rejeu-2 and 3) and runs `node --test` on those files with no `--test-name-pattern`: every test of a file that holds a named test is played, in the file's order. The exit is non-zero when any test of those files is red, a neighbour included. With `--rapport <file>`, the TAP holds every test played, neighbours included. `motif` (the name pattern) goes, with its test. The build steps still follow the files (`src/e2e/`, `src/wasm/`).

## Rejected

- Keeping the name filter and adding the neighbours that come before the named test: node gives no order guarantee to rely on across `describe`, and a neighbour after it can also leave state that a later hook reads.
- Playing the named test alone, then its file on a green: two runs, two reports, and the chain reads one `rapport:`.

## Consequences

Replaying one name of a long file plays the whole file (a screen file takes its full duration). The chain reads in the report which tests were played; it never expects only the named ones.
