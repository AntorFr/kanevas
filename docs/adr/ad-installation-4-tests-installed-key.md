# AD-installation-4 — `tests.outillage` names the scripts that judge

## Status

In force.

## Context

The chain takes the judging scripts from `origin/main` so that a branch cannot change the rule that judges it.

## Decision

`tests.outillage` lists paths the chain takes from `origin/main` before choosing and playing; AD-outillage-1 fixes its content. A test of `src/scripts-tests/` checks that every path `outillage:` names exists and that every script the declared commands run is under one of them.

## Consequences

A declared command that runs a script outside the list fails that test.
