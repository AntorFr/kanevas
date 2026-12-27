# AD-socle-4 — Read, run and served, by literal path

## Status

In force; for the application's own sources, AD-sous-systeme-1 narrows which literals are edges.

## Context

A test that reads `scripts/*.mjs` or a migration folder is affected by a change there although it imports nothing of it (the source-scan tests of `src/scripts-tests/` and `src/services/`).

## Decision

For each file of the reach, a string literal that names a tracked file or folder (resolved from the repository root, then from the folder of the file that holds it; a folder stands for every tracked file under it) is an edge: `readFileSync('scripts/x.mjs')`, `readdirSync('src/services')`, `spawn('node', ['scripts/y.mjs'])`, `join(import.meta.dirname, 'migrations')`. A test whose reach holds a built reference (the literal `dist`, `FRONTEND_DIR`, or a run of `npm run build`) is served built: it reaches every tracked file of `src/`, `frontend/`, `rust/`, the build configuration and the package files. A path the reach calls with a non-literal argument (`readFileSync(variable)`, `spawn(variable)`, `exec` of a template) and no literal of the same file naming a folder that explains it is in doubt: the test is in the socle for any touched file that is not a documentation path (AD-socle-6).

## Rejected options

Following only `import` edges (a test that reads scripts or a migration folder would be skipped by the very change it is about).

## Consequences

In doubt the test is played; the script never guesses that a read is harmless.
