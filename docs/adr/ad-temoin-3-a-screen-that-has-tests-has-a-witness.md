# AD-temoin-3 — A screen that has tests has a witness, and a guard keeps the frame's choice small

## Status

In force.

## Context

A screen without a witness makes the choice widen in silence (AD-temoin-1), and headers added one by one could bring the frame back to every screen.

## Decision

`src/scripts-tests/temoins-ecrans.test.ts` reads the real repository and fails when:

- a screen named by the `// ecrans:` line of at least one screen test has no witness: the message names the screen and the line to add. A screen that no screen test names is not an error, so whoever adds a screen without a test is not stopped; whoever writes its first screen test makes it its witness;
- a `// temoin:` or `// sujet:` line is invalid (AD-temoin-2);
- a change of `frontend/src/cadre.css` and `frontend/src/cadre/Ariane.tsx` alone chooses more than 100 screen tests in the socle, or misses a screen that has tests.

## Consequences

The ceiling is raised only by a decision; the first answer is to drop a `// sujet: cadre` line of a test that is not about the frame.
