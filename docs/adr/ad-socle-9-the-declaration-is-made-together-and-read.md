# AD-socle-9 — The socle declaration is made together and read on `main`

## Status

In force.

## Context

The chain refuses one of the two commands without the other.

## Decision

`socle_liste:` and `jouer:` are declared together in `.sdlc.yaml` `tests:`, with `fichiers:` (the chain brings a red back to its file with it) and `outillage:` (`scripts/niveaux-tests.mjs` and `scripts/tests-attestes.mjs` are named; a script that either runs and is not under `outillage:` fails the test of AD-installation-4). `src/scripts-tests/sdlc-declaration-socle-jouer.test.ts` checks both keys, the presence of `{base}` in the first and of `{fichiers}` in the second, and that neither is declared without the other.

## Consequences

The declaration is judged by the chain's own rule before the chain reads it.
