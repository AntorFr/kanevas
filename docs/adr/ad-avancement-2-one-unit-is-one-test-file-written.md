# AD-avancement-2 — One unit is one test file, written whole when it ends

## Status

In force.

## Context

A killed run must leave a report the chain can read, with no half block.

## Decision

At its start a file receives one line `# en jeu : <file>` (the path as the suite names it); at its end, in a single append, its block: `# Subtest: <file>`, its tests indented with their names as declared (`resultats.tap` escapes `\` and `#`; a skipped test reads `ok`, with no `# SKIP`, and a failing `todo` reads `not ok`, with no `# TODO`, in a file that stays `ok`), then `ok <n> - <file>` (`not ok` when the file fails) and the YAML `duration_ms:`. Both writes are `appendFileSync` of whole lines, so a `SIGKILL` leaves the finished blocks and the `en jeu` lines of the files that were running, never half a block (a trailing partial line is the one thing a reader may drop). An `en jeu` line stays once the block is written: the files that were running are those with a line and no block. With two files at a time (`--concurrence`, default `min(CPUs, 2)`) each running file has its line. The report starts empty at the beginning of an accepted run: the script removes the report of an earlier run first.

*Amended:* only an accepted run empties the report. `tests-attestes.mjs` removes it once every argument is accepted (`--concurrence`, `--faits`, `--jouer` and its list, `--ecrans`, `--fiche`, the base, the modes that exclude each other, the choice of the files) and before the first step it launches (Playwright, the Wasm build, the types, the build), or before the empty `resultats.tap` when nothing is left to play. A level that chooses no file ends there, accepted, before `--faits` is read. A refused launch writes and removes nothing, neither this report nor `resultats.tap`: a test of the suite that checks a refusal used to erase, in the middle of a run, the files already finished. An accepted run that then fails at the types or at the build still leaves no progress report of an earlier run; `resultats.tap`, written when a run ends, is then the earlier one.

*Amended:* a test that plays the launcher plays it in a copy of `scripts/`, in a directory of its own, never at the root of the repository. The one exception is a refusal of `--concurrence`, decided before anything else is read.

## Rejected options

Deriving the progress from `resultats.tap` (written by Node at the end of the run; a killed run keeps nothing the chain can read, and its blocks are not per file). A list of finished files kept in a second ad hoc file (the chain reads the report's format).

## Consequences

A file that was running when the run was killed stays « en jeu » and is played again.
