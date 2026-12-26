# AD-connexion-6 — Creating a universe is the instance admin's

## Status

In force.

## Context

The GM of a universe reaches the image engine, which runs in the pod; a guest must not give that to themselves.

## Decision

`creerUnivers` refuses when its `admin` option is `false` (403); `POST /api/univers` always passes it. A caller that omits it is not checked: a new door to creation must pass it. `GET /api/moi` says `peutCreerUnivers`; E-1 and E-2 offer creation only when it is true. Stub mode leaves creation open to every account: its accounts are fictitious (AD-55).

## Rejected options

Enforcing the rule in stub mode too (the tests and test worlds create universes as ordinary stub accounts). Giving `parents` to the stub's `antor` (the tests that prove it is not admin would turn).

## Consequences

The rule is proven outside the stub, against a simulated provider.
