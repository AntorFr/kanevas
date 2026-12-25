# AD-9 — Authelia says who, the members table says what

## Status

In force; identity and admin completed by AD-connexion-1, 3 and 5 (two providers, one key each, admin from the main provider only).

## Context

Authelia authenticates a person; the universes' roles are the product's business and differ per universe.

## Decision

Authelia provides an identity (the `preferred_username`) and one group, `parents`, which makes the instance admin. A universe role is never read from Authelia nor from the session: it is read from `membres` at each request. The instance admin writes only the members table (AD-86).

## Rejected options

Roles as Authelia groups (one per universe, managed outside the product); roles in the session (a removal would wait for the session to expire).

## Consequences

Removing a member takes effect on the next request; a person without a membership row has nothing of the universe, not even its existence (AD-22).
