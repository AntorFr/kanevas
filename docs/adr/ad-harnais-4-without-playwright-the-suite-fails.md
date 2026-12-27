# AD-harnais-4 — Without Playwright the suite fails; it never skips

## Status

In force.

## Context

A suite that skips its screen tests when the browser is missing reports green without having proved the screens.

## Decision

`harnais.test.ts` throws a clear error at import when Playwright or Chromium cannot be loaded, so every screen test file fails and the suite exits non-zero. `skipBrowser` stays exported and is always `false`, so the `skip: skipBrowser` and `if (skipBrowser) return;` guards of the test files are untouched. `scripts/tests-attestes.mjs` installs Playwright when it is absent.

## Consequences

The Node-only route (typecheck and the non-e2e tests) is a partial proof; only `npm run tests:attestes`, which installs Playwright, plays everything.
