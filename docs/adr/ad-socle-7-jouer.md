# AD-socle-7 — `jouer:` plays a list of files after the build and the typecheck

## Status

In force.

## Context

The socle's files must be played with what `commande:` plays around them.

## Decision

`jouer:` is `npm ci && node scripts/tests-attestes.mjs --jouer {fichiers}`; the option takes the path of a list, one repository-relative file per line, empty lines ignored, never the files on the command line. It runs `build:wasm`, `typecheck`, `build` (never skipped for a non-empty list, since a test may read `dist/`), then `node --test` on those files with the same reporters (`resultats.tap`, `rapport:`/`format: tap`), concurrence and startup lock. The report counts only these files. A line naming no tracked `*.test.ts` of `src/` or `frontend/src/`, a path outside the repository (absolute, `..`) or an unreadable list exits 2 before anything runs. `tests.installation` is not used: `jouer:` installs itself like `commande:` and `fiche:`.

## Consequences

The report of a socle run holds the socle's files only.
