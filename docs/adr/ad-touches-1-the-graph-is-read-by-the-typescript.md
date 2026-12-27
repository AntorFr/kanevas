# AD-touches-1 — The import graph is read by the TypeScript parser

## Status

In force.

## Context

Reading imports by patterns takes a comment, a string or a template for an import.

## Decision

`scripts/niveaux-tests.mjs` parses each `.ts`/`.tsx`/`.mjs`/`.js` file with `ts.createSourceFile` (`typescript` is a dev dependency; the script stays plain `.mjs`, with no `tsx`) and takes, per file, its import declarations (with the named symbols), its re-exports, its dynamic `import('…')` and its `import.meta.glob(…)` calls. CSS and side-effect imports go through the same parse (`analyser`, `lireGraphe`).

## Consequences

A comment, a string or a template that looks like an import is not one.
