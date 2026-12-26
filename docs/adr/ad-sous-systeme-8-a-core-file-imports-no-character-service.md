# AD-sous-systeme-8 — A core file imports nothing from the character service

## Status

In force.

## Context

The need names `src/services/swn/personnages.ts`: a change of it alone must play the tests that exercise the characters and those that really import it, not almost the whole server. The characters work (epic `kanevas-personnages`, not on `main` yet) brings an import of that service in `src/services/historique.ts` (the guard of a character's journal) and in `src/routes/import.ts` (the tool's name). The history service is imported by the core write services, so through it nearly every server test would reach the characters.

## Decision

No file of `src/services/` outside `src/services/swn/`, and not `src/routes/import.ts`, imports `src/services/swn/personnages.ts`. A read that needs the character guard (the journal of a character) lives in `src/services/swn/` and imports the history service, never the reverse; `historique.ts` stays the only writer of its tables. A constant a core file needs (the tool's name) is in a file that imports no service. No route, guard or behaviour changes.

## Rejected options

Posing the guard at startup like the tool registry (AD-sous-systeme-2): one read has one caller, moving it is enough and leaves nothing to pose. Accepting the reach as a real import: the need's own example is such a chain (`app.ts`, `import.ts`, the characters) and asks to cut it.

## Consequences

The guard of AD-sous-systeme-6 holds this once the service exists, together with the ceiling of its change alone: the branch that brings the characters next to this split, from either side, fails there and moves the import. Until then the rule has nothing to check, and the measure of `galaxies.ts` stands for the need's example.

A test reaches the character service when it mounts or imports the star map or the characters, not when it writes a sheet.
