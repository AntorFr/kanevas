# AD-ecrans-liste-2 — The list needs no build, no Playwright and plays no test

## Status

In force.

## Context

The listing must take seconds against the minutes of `ecrans:` itself.

## Decision

Only `npm ci --ignore-scripts` runs (no install script, so no Playwright download and no Wasm build), then the `.mjs` script over `node:` modules, `git` and the `typescript` package that reads the import graph (AD-touches-1: a graph read by patterns is the unreliable one). A test plays the command in a copy where only `npm ci --ignore-scripts` ran and fails if the declared command contains `build`, `playwright` or a test.

## Consequences

`typescript` could be bundled with the script if the consumer of `ecrans_liste` turned out unable to install.
