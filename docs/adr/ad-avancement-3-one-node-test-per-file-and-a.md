# AD-avancement-3 — One `node --test` per file, and a reporter as the writer

## Status

In force.

## Context

Relying on the per-file event order of one Node 20 process (the version of the CI and the image) is fragile.

## Decision

`tests-attestes.mjs` runs a pool (`--concurrence` children, default `min(CPUs, 2)`), each child a `node --test` on one file with the reporters `spec` (stdout, relayed whole when the file ends), `tap` (a temporary file per file, gathered at the end into `resultats.tap`: the files in list order, top-level lines renumbered) and `scripts/avancement-tests.mjs`. The pool writes `# en jeu : <file>` before it starts the child; the reporter, at the end of its stream, appends the block of the file (`AVANCEMENT_FICHIER` and `AVANCEMENT_RANG` come from the child's environment). A `node --test` child killed before its end writes no block; when only the process it starts for the file is killed, the block is written, `not ok`. The writer is shared by every level of `tests-attestes.mjs`, `--jouer` included, and is listed under `tests.outillage`.

## Rejected options

One process for the whole run with the reporter alone (it relies on the per-file event order of Node 20).

## Consequences

One harness startup per file instead of one per run; the order of the report is the reason.
