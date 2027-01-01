# AD-socle-2 — A screen test is in the socle exactly when the screen levels choose it

## Status

In force.

## Context

Two rules for screens would drift. The tests that read a documentation path are added by AD-doc-lue-1 for the level `socle`: the decision and the consequence below leave them out, so after a change of documentation the socle can list more screen tests than `--liste ecrans`.

## Decision

A screen test (`src/e2e/*.test.ts`) is in the socle exactly when `choisirTestsEcran` chooses it: it is modified, or it names a touched screen in its `// ecrans:` line (AD-niveau-4 and 5). A common-frame file reaches every screen: a harness file (`src/e2e/harnais*.ts`, `src/e2e/fixtures/`) and any path the import graph and the exclusion list do not place.

## Consequences

The socle never lists fewer screen tests than `--liste ecrans`, nor more.
