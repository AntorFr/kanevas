# AD-cartes-rendu-2 — « Explorer | Éditer » is the frame's control, held by `useMode`

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-cartes-rendu` (2026-12-15); the screens it governs are in `docs/systemes/socle/navigation-cartes-rendu.md`.

## Decision

The maps fill the frame's mode slot through `ModesSurface` with a mapping of the three map modes onto two; « Voyage » is a toggle command. The three values, the address, the browser's memory and `useMode`, the only reader of both, are those of AD-modes-1.

## Rejected options

Declared path modes (the frame's navigation would bypass `useMode` and remount the map); three segments (Monsieur, 2026-12-11).

## Consequences

See `docs/systemes/socle/navigation-cartes-rendu.md`.
