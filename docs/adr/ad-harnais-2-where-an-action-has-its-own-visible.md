# AD-harnais-2 — Where an action has its own visible result, the test waits for it

## Status

In force.

## Context

A fixed delay or a longer polling loop hides the cause of a slow step and breaks under load.

## Decision

A test waits for the visible result of its action (`expect(locator)` or `locator.waitFor()` on the new heading, row, message or the vanished control), through a harness helper when two files need it (`attendreVisible`, `attendreAbsent`, `attendreTexte`). A delay is replaced that way, never by a longer delay or a polling loop of the test's own. A debounced input (search, 300 ms) is waited through its result, not its debounce. Call sites of `attendre` are rewritten only where a test was observed to read state too early, or in a file already changed for a `waitForTimeout`.

## Consequences

The three helpers live in the harness; a new wait goes through them.
