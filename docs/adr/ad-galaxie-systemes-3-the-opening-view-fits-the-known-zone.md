# AD-galaxie-systemes-3 — The opening view fits the known zone as the reader reads it; the grid and the empty state follow it

## Status

In force.

## Context

Binds: B-117, AD-rendu-9, AD-masquer-1.

## Decision

a pure function of the browser, `cadrerZoneConnue(systemes, zones, fenetre: {w, h})` (`carte-cadrage.ts`), returns the view that holds the bounding box of the readable defined systems and of the hexagons of the readable zones (a polygon by its contour, a set by its ranges) centred in the window, with a margin of 8 % of the window; the lowest zoom is lowered to that fit when the zone is wider than today's lowest zoom (`tailleMinimale`), down to one hexagon of 4 px at most and never past `BLOCS_MAX` blocks in the window (beyond, the fit is made on the part within the cap and the zoom stays at its lowest). Before any block is in, the view opens at `zoomDecouverte` (the lowest the cap allows) and the SVG stays hidden; the fit is then recomputed as blocks arrive (a far system only shows once its block is in) until the reader moves the view or a link has centred it, and the lowest zoom is computed on 70 % of the window (the zoom column and the legend sit over the corners), so the floor never keeps the fit from being reached. The grid of the SVG is drawn only inside the known zone, with a margin of one block. The map's ground follows the theme through the existing tokens (no white card in the light theme). With no readable defined system and no drawn star in the blocks read, the map shows one line, « Le ciel est vide ici. » (`role="status"`), instead of the grid.

## Rejected options

a read of the whole plane to frame it; a framing computed on the unfiltered set (it would reveal a hidden system by the margin).

*Amended:* the galaxy opens on the hexagons of the zones the reader reads that are shown at the opening, never a secret one (else on the known systems), with a margin of 400 world px, at a zoom of at most 1.2 and never under 0.08 (`ouverture` in `Carte.tsx`), and « Recentrer » returns there. `cadrerZoneConnue` has no caller, the grid runs two rings past the known hexagons, and the ground is the same dark sky in both themes.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
