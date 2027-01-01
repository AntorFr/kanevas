# AD-socle-6 — What touches no test

## Status

In force. Amended by AD-doc-lue-1 (a page a screen test reads) and AD-doc-lue-2 (a deleted page chooses the tests that read it).

## Context

Documentation and chain paths change no test outcome.

## Decision

After the reach, a touched path that no test reaches touches no test when it is a documentation or chain path: `docs/` (unless a test reads it, AD-socle-4: `docs/guides/tests-ecran/` is read by the inventory test), `README.md`, `ARCHITECTURE.md`, `CLAUDE.md`, `.agent/`, `.github/` (unless read), a file removed from the repository whose path is a documentation path and that no test still reads, by its path or a folder above it (AD-doc-lue-2), and a deleted test file (nothing left to play). A deleted file that is not one of these puts every test file in the socle, because the reach of a deleted file cannot be read from the head.

## Consequences

The deleted-file rule is the cheapest to undo and may be refined if the measure asks for it.
