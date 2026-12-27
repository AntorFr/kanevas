# AD-avancement-1 — `tests.avancement` declares the progress report

## Status

In force.

## Context

A proof cut by its deadline must keep the test files it finished so that the next attempt on the same commit plays only the rest.

## Decision

`.sdlc.yaml` declares `tests.avancement: resultats-avancement.tap` (git-ignored, next to `resultats.tap` in `.gitignore`): a TAP report, never the file of `rapport:`. The same path is the constant `AVANCEMENT` of `scripts/avancement-tests.mjs`.

## Consequences

A script test fails when the constant differs from the declared key, or when the key equals `rapport:`.
