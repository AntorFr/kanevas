# AD-harnais-1 — `attendre(page)` waits for the page to be settled

## Status

In force.

## Context

Screen tests need a point where an action's result can be read. Waiting for network silence or a fixed delay is flaky in a loaded pod, and about 900 call sites in about 130 files already call `attendre`.

## Decision

`attendre(page)` keeps its name and signature and resolves when the page is settled: (a) no same-origin `fetch`/`XHR` of the application is in flight, counted by a small script every context of the harness receives at creation (`addInitScript`; `launch()` wraps `browser.newContext`, so contexts created by tests carry it too, with or without `connecte`); (b) no loading sign is visible: no `[aria-busy="true"]` and no `role="status"` element whose text starts with « Chargement » (the `Chargement`, `ChargementListe` and `SqueletteFiche` states of `ui/`); (c) the DOM has seen no mutation for two animation frames. It never calls `waitForLoadState('networkidle')` and never sleeps. The pages of the harness's contexts get `waitForLoadState` wrapped so that `'networkidle'` runs `attendre` and any other state passes through. A page that never settles fails with the unsettled sign in the message (counter, busy element), inside the page's default timeout.

## Rejected options

A fixed grace delay after `networkidle` (a delay again). Waiting on every request including third-party ones (a font or an analytics call would block). Rewriting the call sites to per-action waits in one go (it conflicts with parallel work, and the shared function already carries the rule).

## Consequences

The direct `waitForLoadState('networkidle')` calls of the test files keep working unchanged. `src/e2e/harnais-attendre.test.ts` proves that `attendre` waits for a delayed response and a delayed render and fails with the unsettled sign when a request never ends.
