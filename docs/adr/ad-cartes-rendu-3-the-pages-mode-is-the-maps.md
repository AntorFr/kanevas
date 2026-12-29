# AD-cartes-rendu-3 — On these maps the page's `?mode=` is the map's; Player mode is the toggle's state

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-cartes-rendu` (2026-12-15); the screens it governs are in `docs/systemes/socle/navigation-cartes-rendu.md`.

## Decision

The GM's Player mode on E-21 and E-23 is never written into nor read from the page's address; `?mode=joueur` there is an unknown map mode. It goes to the API reads only.

## Rejected options

A second parameter for Player mode on these maps: no reader asks for a link that opens in Player mode.

## Consequences

See `docs/systemes/socle/navigation-cartes-rendu.md`.
