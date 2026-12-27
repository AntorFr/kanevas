# AD-suggestion-comptes-5 — Proof of the suggestion

## Status

In force.

## Context

The suggestion is a read behind three doors with three guards.

## Decision

A service test covers prefix, case, escaping, the cap of 8, the exclusion of members and the empty prefix. Route tests cover each door (GM, player, foreign GM, admin, non-admin: 404 byte for byte like the add). One screen test per screen covers only what the user sees: type, pick with the keyboard, the field filled, « Ajouter » adds.

## Consequences

Screen tests are listed in `docs/guides/tests-ecran/lot-*.md`.
