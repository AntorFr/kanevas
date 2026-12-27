# AD-11 — Game system: an entity shared across universes

## Status

In force.

## Context

Several universes play the same game system and share its reference material; their lore must stay separate.

## Decision

A game system is its own entity (`systemes_jeu`), shared by the universes attached to it. The reference material (rules, creatures, items) is common; the lore of each universe stays specific to it. A universe has at most one system.

## Rejected options

A system as a sub-element of one universe (it could not be shared); copying the reference material into each universe (the copies diverge).

## Consequences

AD-23 gives the system its own existence, AD-94 its own address, AD-84 the confidentiality of the universes that share it. See `docs/systemes/systemes-jeu.md`.
