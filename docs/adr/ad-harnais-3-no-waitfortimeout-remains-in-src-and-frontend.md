# AD-harnais-3 — No `waitForTimeout` and no statement-level sleep in the screen tests

## Status

In force.

## Context

A sleep proves nothing about the state of the page and costs time on every run.

## Decision

No `waitForTimeout` remains in `src/` and `frontend/src/`, nor a statement-level sleep (`await new Promise((r) => setTimeout(r, N));` alone on its line) in an e2e file. A delay inside a `route` handler that simulates a slow server is not a wait and stays, as does a pause in a loop polling a server process or a delay that proves a lock holds a process back (`healthz.test.ts`, `oidc-login.test.ts`, `harnais-concurrence.test.ts`): the guard test lists these three files, one reason each. A test whose delay stood for « nothing happens » asserts the absence on the settled page (`attendre`, then the check), or is removed when it proves nothing a faster test does not.

## Consequences

`src/e2e/harnais-sans-delai.test.ts` fails if `waitForTimeout` or a statement-level sleep appears in `src/e2e` (its own file and `harnais-attendre.test.ts` excluded), so the rule cannot come back unnoticed.
