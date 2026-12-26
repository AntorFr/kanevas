# AD-cartes-rendu-6 — The two maps publish their view's state; Player mode joins it

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-cartes-rendu` (2026-12-15); the screens it governs are in `docs/systemes/socle/navigation-cartes-rendu.md`.

## Decision

E-21 and E-23 register their view rectangle (in their own plan units) and a state made of selection keys, the panel's state and `modeJoueur`, never content. A key absent from the read is dropped.

## Rejected options

The galaxy's own memory of the view (`vue-retour.ts`) for this return: it is read once and erased, and serves « Galaxie ».

## Consequences

See `docs/systemes/socle/navigation-cartes-rendu.md`.
