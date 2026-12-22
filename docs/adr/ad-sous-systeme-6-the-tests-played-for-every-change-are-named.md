# AD-sous-systeme-6 — The tests played for every change are named, and a guard keeps the others narrow

## Status

In force.

## Context

The need asks that no test be replayed for every change for want of a readable reach, except those named with their reason, and that the features still in flight (characters, map norms, public sign-in) can bring their server tests in without bringing the whole stub back.

## Decision

`docs/systemes/harnais/portee.md` holds, under « Played for every change », one table row per test file of `src/` or `frontend/src/` that the socle chooses for any change of the build (served built, AD-socle-4) or that imports `src/app.ts` or `src/bouchon/depart.ts`, with its reason. `src/scripts-tests/socle-portee-lisible.test.ts` computes, on the repository's head and with the functions of `scripts/niveaux-tests.mjs`, the off-screen tests in doubt (it fails on any: no row can excuse a doubt, AD-sous-systeme-5), the off-screen tests served built, and the test files that import `src/app.ts`, `src/bouchon/depart.ts` or `src/outils/modules.ts`; it fails when a file of the last two sets is not in the table, and when a row of the table names a file that is in neither (a stale row). It also measures the socle of a change of one service file of the star map (`src/services/swn/galaxies.ts`) and of a lone server test file, and fails above the ceilings the page states.

## Rejected options

A count threshold only (a new broad test would pass under the threshold unseen). A lint on import paths without the script's own computation (it would disagree with the socle it guards).

## Consequences

A feature that adds a server test mounting the whole application or the whole stub fails this test on its own branch, and either mounts its subsystem or names its test with a reason a reviewer reads.
