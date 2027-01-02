# AD-socle-2 — A screen test is in the socle exactly when the screen levels choose it

## Status

In force. Amended by AD-temoin-1: a common file (frame, interface library) that touches nearly every screen takes only its own tests and the witnesses.

## Context

Two rules for screens would drift. The tests that read a documentation path are added by AD-doc-lue-1 for the level `socle`: the decision and the consequence below leave them out, so after a change of documentation the socle can list more screen tests than `--liste ecrans`.

## Decision

Except for a common file (AD-temoin-1), a screen test (`src/e2e/*.test.ts`) is in the socle exactly when `choisirTestsEcran` chooses it: it is modified, or it names a touched screen in its `// ecrans:` line (AD-niveau-4 and 5). A harness file (`src/e2e/harnais*.ts`, `src/e2e/fixtures/`) and any path the import graph, the exclusion list and AD-temoin-1 do not place reach every screen.

## Consequences

The socle lists the screen tests of `--liste ecrans`, fewer only for a common file; more only for a deleted file (AD-socle-6).
