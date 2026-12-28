# AD-cartes-rendu-1 — The galaxy's tool client declares `surface` for a map, `documents` otherwise

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-cartes-rendu` (2026-12-15); the screens it governs are in `docs/systemes/socle/navigation-cartes-rendu.md`.

## Decision

`OutilClient.nature` of `swn/galaxie` (the function form of AD-surfaces-1) answers `surface` when the route carries a galaxy on `outil-cible`, and on the inside routes (`outil-interieur`, `outil-astre`); `outil-reglages` and refusal pages stay `documents`.

## Rejected options

A nature read from the screen's first read: it is unknown when the frame is chosen.

## Consequences

See `docs/systemes/socle/navigation-cartes-rendu.md`.
