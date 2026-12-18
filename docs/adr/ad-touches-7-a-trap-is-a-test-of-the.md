# AD-touches-7 — A trap of the choice is a test of the script

## Status

In force.

## Context

Each rule that narrows the choice needs a test that fails without it.

## Decision

`src/scripts-tests/niveaux-ecrans-choix.test.ts` (fixture tree on a scratch git repository) holds one test per trap: a barrel (`export *` and `export { … } from`), a type-only import (both spellings), an `import.meta.glob` (literal, array with `!`, non-literal), and the Rust rule (module loaded by one page, by none, `chargerModule` non-literal, Cargo files).

## Consequences

Each test fails on a script that lacks its rule.
