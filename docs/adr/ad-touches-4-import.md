# AD-touches-4 — `import.meta.glob` is an edge to every file its patterns match

## Status

In force.

## Context

A registry that globs its blocks loads them without any `import` statement.

## Decision

The literal first argument (a string or an array of strings, `!` patterns subtracting) is resolved from the importing file and matched against the repository's file list (`*`, `**`, `?`, `{a,b}`); the options `eager`, `import` and `query` do not change the edge. A pattern that is not a literal (a variable, a template with `${}`) is an edge to every file under the importing file's folder, not to nothing.

## Consequences

A page whose sub-folder holds a `registre.ts` globbing `./blocs/*.tsx` reaches those blocks.
