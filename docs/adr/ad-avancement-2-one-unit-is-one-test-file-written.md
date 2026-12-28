# AD-avancement-2 — One unit is one test file, written whole when it ends

## Status

In force.

## Context

A killed run must leave a report the chain can read, with no half block.

## Decision

At its start a file receives one line `# en jeu : <file>` (the path as the suite names it); at its end, in a single append, its block: `# Subtest: <file>`, its tests indented with the names `resultats.tap` gives them, then `ok <n> - <file>` (`not ok` when the file fails) and the YAML `duration_ms:`. Both writes are `appendFileSync` of whole lines, so a `SIGKILL` leaves the finished blocks and the `en jeu` lines of the files that were running, never half a block (a trailing partial line is the one thing a reader may drop). With two files at a time (`--concurrence`, default 2) each running file has its line. The report starts empty at the beginning of a run: the script removes the report of an earlier run first.

## Rejected options

Deriving the progress from `resultats.tap` (written by Node at the end of the run; a killed run keeps nothing the chain can read, and its blocks are not per file). A list of finished files kept in a second ad hoc file (the chain reads the report's format).

## Consequences

A file that was running when the run was killed stays « en jeu » and is played again.
