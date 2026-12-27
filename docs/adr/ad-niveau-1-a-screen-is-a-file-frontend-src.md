# AD-niveau-1 — A screen is a file of `frontend/src/ecrans/`, a screen test is a file of `src/e2e/`

## Status

In force.

## Context

The choice of tests by touched screens needs a definition of a screen and of a screen test that a script can read.

## Decision

A screen is a file `frontend/src/ecrans/<nom>.tsx` (the registry's own glob, `frontend/src/registre.ts`; sub-folders hold components, not screens); its name is the file stem. A screen test is a test file under `src/e2e/` (a browser and a server). Every other test is off-screen and is played at every level that plays the suite.

## Consequences

`local:` leaves out `src/e2e/`; `ecrans:` and `fiche:` choose among it.
