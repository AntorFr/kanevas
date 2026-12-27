# AD-socle-3 — An off-screen test file is in the socle when one of four things holds

## Status

In force.

## Context

A server-only change is proved by the off-screen tests it can reach.

## Decision

A test is in the socle when (a) it is in `{base}..HEAD`; (b) a touched file is in its reach: the files it imports (value imports and re-exports only, since a type-only import is no edge by AD-touches-3; `import()` and `import.meta.glob` are edges by AD-touches-4), followed transitively; (c) a touched file is read, run or served by it (AD-socle-4); (d) what prepares it changed (AD-socle-5). The reach reuses `analyser`, `resoudreImport`, `fichiersDuGlob` and the barrel and declaration precision of AD-ecrans-ui-3 and 4 only where it is already exact for a test; otherwise a named import links the whole module (more tests, never fewer). It is read with the TypeScript parser, never from a hand-kept map.

## Rejected options

A map of module to tests kept in a file (it drifts from the code). Selecting by the name of the changed file in a test's text (a substring is no read).

## Consequences

A test is never left out because its link is indirect.
