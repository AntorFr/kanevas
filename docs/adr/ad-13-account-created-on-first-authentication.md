# AD-13 — An account is created at the first authentication

## Status

In force.

## Context

Nobody creates accounts by hand; Authelia already knows the people.

## Decision

The OIDC callback creates the account row (`comptes`: the `preferred_username`, a creation date, no role) the first time an identity signs in. A new account has access to no universe.

## Consequences

A GM can add only an account that has signed in at least once (« Ce compte ne s'est jamais connecté. »); nothing is invited or pre-created.
