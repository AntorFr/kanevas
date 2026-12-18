# AD-niveau-2 — The touched files come from the diff, their screens from the import graph

## Status

In force.

## Context

A change must select the screens it can alter, without a map kept by hand.

## Decision

The files `{base}..HEAD` touches come from `git diff --name-only <base> HEAD` (committed work only: `attester` refuses a dirty tree). A touched file touches the screens whose page reaches it through the import graph (static `import … from`, `export … from`, dynamic `import('…')`, CSS imports; relative paths resolved with `.ts`/`.tsx`/`.css`/`/index.*`, and the `../../src/…` imports of the frontend into the server's pure modules). The graph is read from the sources by `scripts/niveaux-tests.mjs`, never kept in a file.

## Rejected options

A hand-kept map of module to screens (it drifts from the code). A bundler's own graph (it is slower than the selection it serves and needs a build before choosing, while the chain reads `--liste` with no build).

## Consequences

The precision of the graph is the subject of AD-touches-1 to 9 and AD-ecrans-ui-1 to 7.
