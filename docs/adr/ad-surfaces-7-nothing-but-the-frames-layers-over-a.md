# AD-surfaces-7 — Nothing but the frame's layers over a surface

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-surfaces` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

Nothing but the frame's layers over a surface. A screen test on each of E-11, E-28, E-29 lists the elements hit at a grid of points over the viewport (`elementsFromPoint`) and asserts each belongs to the surface, the pill, the commands, a `PanneauSurface`, a `BandeauSurface` or `#pied-cadre` (plus the stub banner); the documents bar, `main.principal` and a breadcrumb are absent. Keyboard order (Tab from the top): pill, commands, panels, surface.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
