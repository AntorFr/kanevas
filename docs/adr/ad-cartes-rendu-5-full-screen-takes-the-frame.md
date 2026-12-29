# AD-cartes-rendu-5 — « Plein écran » is a frame command and takes the whole frame

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-cartes-rendu` (2026-12-15); the screens it governs are in `docs/systemes/socle/navigation-cartes-rendu.md`.

## Decision

It sits in the `dernier` slot of the commands row and asks full screen for the surface frame's root; it is absent where `document.fullscreenEnabled` is false. A refused request keeps the frame, which already takes the window.

## Rejected options

Full screen of the map's container: the pill, the commands and the panels of the frame would vanish.

## Consequences

See `docs/systemes/socle/navigation-cartes-rendu.md`.
