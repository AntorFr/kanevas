# AD-navigation-univers-4 — The annex panel is the sheet's read view in a panel

Status: in force.

## Context

Decided in the framing of `kanevas-navigation-univers` (2026-12-10); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

The annex panel is the sheet's read view in a panel. It calls the existing `lireFiche` (read form for the viewer, GM blocks only for a GM outside Player mode, links resolved by `resolveurLiens`, AD-100) and adds no route. It opens from the **« Fiche » button of a selection** (a click only selects, in every mode: Monsieur, 2026-12-11, B-167) or from the quick opening on a surface. The id of the element's sheet comes from the surface's own read (`elements_carte.fiche_id` for a map's pins, the node's own sheet id in the graph `lireCarte` returns for a graph node, the battle map's `pions[].fiche_id` for a token and its element's linked sheet for an element), already under the guards; `kanevas-carte-rendu`'s maps (galaxy, system map) get no « Fiche » button for now, their panels stay as that epic builds them. Links inside the panel are caught by the panel and navigate **in the panel** (an in-memory stack, never the address); « Ouvrir la fiche » is an ordinary navigation to E-9. **Prevents**: a second renderer (AD-95); a sheet's content kept outside the panel's life. **Proof**: a route-level test that the panel's read equals E-9's for each role; screen: click (selects, no panel), « Fiche », link, back arrow, « Ouvrir la fiche ». The battle map's existing sheet panel (E-28 / E-29) **becomes** this panel — one panel, its « Ouvrir la fiche » entries renamed « Fiche ». *Rejected*: two sheet panels on the battle map; the click opening the sheet (it already selects and moves, B-167); a sheet inside carte-rendu's system panel (Monsieur kept that panel as built).

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
