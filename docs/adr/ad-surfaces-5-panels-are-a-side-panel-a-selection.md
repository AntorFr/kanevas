# AD-surfaces-5 — Panels are a side panel, a selection bar or a bottom sheet, by CSS only

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-surfaces` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

Panels are a side panel, a selection bar or a bottom sheet, by CSS only. `PanneauSurface cote="droite"` is a floating column (300 px; 320 px for E-22's results) from under the pill row to the bottom; `cote="gauche"` a tools column; `cote="bas"` a bar centred at the bottom; below 760 px a side panel becomes a bottom sheet (`max-height: 46dvh`, own scroll, safe area) shown when the tool's « Panneau » state is open. The tool keeps the open state it has today (`panneau`, `setPanneau`); the frame reads none of it. The editor's and the table's `etroit` move from 768 px to the charter's 760 px.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
