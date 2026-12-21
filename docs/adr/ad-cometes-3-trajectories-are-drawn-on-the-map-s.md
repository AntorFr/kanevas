# AD-cometes-3 — Trajectories are drawn on the map's canvas, the chosen one in the gold the gardien names, the others discreet, and a comet stays readable at every scale

## Status

In force.

## Context

Binds: B-116, AD-rendu-6, AD-rendu-1.

Prevents: a hex literal in a component, a head that vanishes at the zoom-out, a trajectory that can be clicked or tabbed to.

## Decision

in the canvas pass of `CarteSysteme.tsx`, before the sprites: every comet's trajectory as a 1 px dashed line in `--ciel-trait` (the readers see where every comet goes), the **chosen** comet's (`selection`) as a 2 px continuous line in `--ciel-or`, the gardien's token (`docs/charte.md` « Comets »: `#f2c36b` in both themes), read by `getComputedStyle` with the other canvas tokens (AD-rendu-6); a trajectory is neither a target nor in the tab order (the comet's button is), and the map's text alternative says « Trajectoire de <nom> affichée » while a comet is chosen. Readability: a comet's head is never drawn under `RAYON_TETE_MIN_PX = 4`, and when its sprite's side is under `COTE_COURONNE_PX = 24` the canvas adds a coma (a radial gradient of the aspect's `couleur`, 12 px of radius, 24 px across, `lighter`; the radius is a literal of the canvas pass, `COTE_COURONNE_PX` being the only constant of the threshold) so the comet stays seen at the zoom-out; the sizes are pixels fixed by the constants, never by the zoom (AD-rendu-1). The trajectory exists for every reader of the system (a comet has no secret: B-88) and in every mode (B-121).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
