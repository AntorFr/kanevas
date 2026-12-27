# AD-installation-3 — `tests.fichiers` prints the file of each named test

## Status

In force.

## Context

The chain brings a red back to its file to replay it.

## Decision

`tests.fichiers: node scripts/rejouer-tests.mjs --fichiers {tests}` prints `name<TAB>file`, one line per (name, file) pair, using `resoudre` and `cheminDeclare` (the replay's own resolution, so the two cannot disagree). It plays nothing and needs no `npm ci` and no build. A name found in no file prints nothing on stdout and is named on stderr; the exit is 1 and the names found are still printed.

## Consequences

The resolution of a name is one function for the replay and for the listing.
