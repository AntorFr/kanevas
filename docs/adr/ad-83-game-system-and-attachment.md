# AD-83 — Game system and attachment

## Status

In force for the attachment; its access rule is replaced by AD-94.

## Context

A universe optionally carries a system; the first design reached the system only through a universe of which the account was a member.

## Decision

`systemes_jeu` has no universe; a universe carries an optional `systeme_id`. « Créer et rattacher » is a single transaction. The rule « access always goes through a universe » (`/api/univers/:id/systeme`) is replaced by AD-94: a system has its own address and routes.

## Rejected options

An `/api/systemes/:id` address guarded by attachment to one of the account's universes was rejected then for its cost (a query per read, no gain); AD-94 accepts that cost because the navigation model now requires it.

## Consequences

The catalogue provides names only; AD-84 keeps the neighbouring universes private.
