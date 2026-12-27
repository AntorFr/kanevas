# AD-23 — `systeme_jeu` without a universe; a universe references it

## Status

In force.

## Context

AD-11 needs a system that exists independently of any universe.

## Decision

`systemes_jeu` is a table with no universe column; `univers.systeme_id` (optional) references it. Detaching sets `systeme_id` to `NULL` and touches nothing of the system. `changerSysteme` in `services/systemes.ts` is the one writer of `univers.systeme_id`.

## Rejected options

A system row owned by a universe.

## Consequences

The catalogue starts empty outside stub mode; systems are created by GMs.
