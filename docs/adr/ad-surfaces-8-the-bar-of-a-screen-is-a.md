# AD-surfaces-8 — The bar of a screen is a variant of the surface frame, not a second frame

Status: in force.

## Context

Decided when the first wave of `kanevas-table` was assembled (2026-12-28). The game screen of a session needs a row of its own at the top of the viewport (its tabs, the scene, what the players see), where the surface frame draws the pill and the commands. The screens the frame governs are in `docs/systemes/socle/navigation-surfaces.md`.

## Decision

The bar of a screen is a variant of the surface frame, not a second frame. A surface screen declares a centre with `CentreSurface` (`frontend/src/cadre/surface.tsx`); the frame (`CadreSurface.tsx`) then mounts `centre-surface` between the pill and the commands, and only while that screen is mounted. The pill keeps the universe seal and the search; the screen's own commands fold into « Commandes » with the mode control; the assistant key stays. The height of the row is the screen's (`--h-centre`), and the class the screen gives is added to the root of the frame, so that the pieces of the frame take the screen's palette. Outside a frame `CentreSurface` renders its children in place. The variant is generic and one screen uses it: the game screen of the session (`frontend/src/outils/table/seance/coquille/`). **Proof**: `frontend/src/cadre/surface-centre.test.ts` (the centre is mounted between the pill and the commands, leaves with the screen, and the other surfaces keep their frame) and `frontend/src/outils/table/seance/coquille/coquille-dom.test.ts` (the shell in the real frame, measured).

## Rejected options

- **A frame of its own for the game screen.** Two frames would each have to keep the pill, the search, the mode control, the assistant, the banners and the foot slot, and AD-surfaces-7 (nothing but the frame's layers over a surface) would have to be proved twice.
- **The screen's row drawn over the surface, under the frame's row.** It costs a second row of the viewport on a tablet held in landscape, where the height is what the table lacks.

## Consequences

A screen that needs a bar declares a centre; it never draws over the pill or the commands, and never hides them. See `docs/systemes/socle/navigation-surfaces.md` (« Centre variant ») for what the frame shows then.
