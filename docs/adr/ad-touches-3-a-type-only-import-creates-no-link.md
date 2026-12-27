# AD-touches-3 — A type-only import creates no link

## Status

In force.

## Context

The build erases type-only imports, so they cannot change what a page shows.

## Decision

`import type { T } from …`, `import { type T } from …` (every specifier typed) and `export type { T } from …` are not edges (`isolatedModules`, no `verbatimModuleSyntax` in `tsconfig.json` nor `frontend/tsconfig.json`). A declaration mixing values and types links the values only. `import type X = require()` and the other forms the build keeps stay edges.

## Consequences

A test fails if either tsconfig sets `verbatimModuleSyntax` or `importsNotUsedAsValues: preserve`, because a type import would then keep its side effects.
