# AD-cometes-3 — Trajectories are drawn on the map's canvas, the chosen one in the gold the gardien names, the others discreet, and a comet stays readable at every scale

## Status

In force.

## Context

Binds: B-116, AD-rendu-6, AD-rendu-1.

Prevents: a hex literal in a component, a trajectory that can be clicked or tabbed to.

## Decision

In the canvas pass of `CarteSysteme.tsx`, before the sprites, when the orbits are shown: the trajectory of every comet whose aspect carries a numeric `perihelie` (a comet without one has the faint ring of `orbitesAstres` instead) as a 1 px dashed line (`[3, 5]`) in `--nuit-trajet-comete`, the **chosen** comet's (`selection`) as a 1 px continuous line in `--nuit-orbite-choisie` (gold), drawn last so that it lies over the others; the two tokens are those of the night palette of the map (`carte-palette.css`), read by `getComputedStyle` with the other canvas tokens (AD-rendu-6; `docs/charte.md` « Comets »). A trajectory is neither a target nor in the tab order (the comet's button is), and the canvas carries `data-trajet-comete` (`{ cle, couleur, epaisseur, tirets }` per trajectory) for the screen test. Sizes are pixels fixed by the constants, never by the zoom (AD-rendu-1). The trajectory exists for every reader of the system (a comet has no secret: B-88) and in every mode (B-121).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
