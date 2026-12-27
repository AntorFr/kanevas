# AD-portes-3 — The stub token of level `administrateur`

## Status

In force.

## Context

The administrator's doors must be playable in the stub.

## Decision

`JETON_BOUCHON_ADMIN` (`bouchon/depart.ts`) is seeded at the stub start the way `JETON_BOUCHON` is: account `admin`, `niveau_tous = 'administrateur'`, all universes, the content permission, 365 days; it stamps the account's `admin_vu_le` to the seed's time. The stamp ages out like a session; a sign-in of `admin` at `/connexion-bouchon` renews it. The token opens the instance routes and the seven tools, nothing else.

## Rejected options

A stub token that bypasses `estAdministrateurJeton`; a second rule for the stub.
