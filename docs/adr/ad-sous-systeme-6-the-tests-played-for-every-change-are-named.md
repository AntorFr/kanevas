# AD-sous-systeme-6 — The tests played for every change are named, and a guard keeps the others narrow

## Status

In force.

## Context

The need asks that no test be replayed for every change for want of a readable reach, except those named with their reason, and that the features still in flight (characters, map norms, public sign-in) can bring their server tests in without bringing the whole stub back.

## Decision

`docs/systemes/harnais/portee.md` holds, under « Played for every change », one table row per test file of `src/` or `frontend/src/` that the socle chooses for any change of the build (served built, AD-socle-4) or that imports `src/app.ts`, `src/bouchon/depart.ts` or `src/outils/modules.ts`, or that a change of another off-screen test file chooses (a broad reader: it reads, by design, a folder that holds the test files of other subsystems — a test of the socle that runs the selection over the repository, a scan of every source of `src/`), with its reason. A broad reader whose scan stays under a narrower folder names that folder instead (AD-sous-systeme-5) and has no row. `src/scripts-tests/socle-portee-lisible.test.ts` computes, on the repository's head and with the functions of `scripts/niveaux-tests.mjs`, the off-screen tests in doubt (it fails on any: no row can excuse a doubt, AD-sous-systeme-5), the off-screen tests served built, and the test files that import `src/app.ts`, `src/bouchon/depart.ts` or `src/outils/modules.ts`, and the broad readers (for a change of a lone off-screen test file, the other off-screen tests it chooses; the guard itself reads every test file, so it is a broad reader with its own row); it fails when a file of the last three sets is not in the table, and when a row of the table names a file that is in neither (a stale row). It also measures the socle of a change of one service file of the star map (`src/services/swn/galaxies.ts`) and of a lone server test file, and fails above the ceilings the page states, rows of the table excepted in both, and, for the star map, the tests that import it themselves (a file of `src/outils/swn/`, of `src/services/swn/` or `src/bouchon/semis/swn.ts`) excepted too: they exercise it, so their choice is what the socle is for (amended 2026-12-24: 146 of the 158 tests chosen outside the table on the delivered head were such tests; amended 2026-12-24: broad readers were not foreseen, and 63 of them made « a lone test file chooses only itself » unreachable without naming them).

## Rejected options

Excusing broad readers by a rule of the script (a folder read by a test reaching only the non-test files under it): the harness tests do read every test file, and their result moves with them. A count threshold only (a new broad test would pass under the threshold unseen). A lint on import paths without the script's own computation (it would disagree with the socle it guards).

## Consequences

A feature that adds a server test mounting the whole application or the whole stub fails this test on its own branch, and either mounts its subsystem or names its test with a reason a reviewer reads.
