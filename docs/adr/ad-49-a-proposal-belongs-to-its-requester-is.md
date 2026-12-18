# AD-49 — A proposal belongs to its requester, is applied once, and only if the section has not changed

## Status

In force.

## Context

Two GMs, or one GM and a later edit, could collide with a proposal.

## Decision

A proposal is read, applied and abandoned only by its requester, still a GM of the universe; anyone else gets `introuvable`. It is applied once. It is applied only if the section's `version` still equals the one the proposal read; otherwise nothing is written (`section_modifiee`).

## Consequences

The state of a proposal (`en_attente`, `perimee`, `appliquee`) is computed at each read, never stored (AD-81).
