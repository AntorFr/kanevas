# AD-touches-6 — A screen test with no `// ecrans:` line is refused

## Status

In force.

## Context

A test with no header would play as soon as any screen is touched, and a missing line stays hidden until then.

## Decision

`ecransDeclares` returning `null` is an error in `choisirTestsEcran`: it names the file and says to run `scripts/proposer-ecrans.mjs`. The error is raised at every level and for every changed file, chosen or not. A test that opens no screen of the registry names a screen it touches through its harness, never a list of all.

## Rejected options

Leaving a header-less test as « plays always » and only counting them (the cheapest to fix, and the one that silently regrows).

## Consequences

`src/scripts-tests/` fails on the repository's own tests the same way.
