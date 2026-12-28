# AD-comete-pose-2 — The pose places the head and the tails as the reference does; the physics stays

## Status

In force.

## Context

*Binds*: AD-comete-pose-1, AD-carte-1. *Prevents*: a head-on comet placed as a side view; a star's glow on the side of the tails; a left pose that is not the mirror of the right one.

## Decision

the tails' way is `d = (cote · cos angle, sin angle)` (picture units, y down); the head sits `recul = 0.12 + 0.18 × (1 − vue)` from the middle against the tails, `(0.5 − d.x · recul, 0.5 − d.y · recul)` in the square of the height (the reference's `recul`; the height stays Kanevas's 0.5, not the reference's `CENTRE_Y` 0.45, so the tails' axis still runs through the middle and the illustration's round fade stays centred on it). `vue` scales the tails and the head continuously, with the reference's factors already in the code (`longueur × (1 − 0.65 vue)`, `ouverture × (1 + 1.6 vue)`, `tete × (1 + 0.5 vue)`). The coordinate across the axis is multiplied by `−cote × signe(courbure)` (it was `sens × signe`): a pose with `cote` −1 is the mirror image of the same pose with `cote` +1, and the dust bends to the same side of its tail in the mirror, as before. The photograph's glow of the star stays beyond the top on the side opposite the tails, at `(0.5 − 0.65 · cote, −0.12)` (the reference's `lueur`). The gas tail stays straight, the dust tail bent by `courbure`, with the same layers, draws and finish; nothing else of the illustration (its fade, its bloom, its alpha) nor of the photograph (its sky, its bloom) changes.

## Rejected options

the reference's `CENTRE_Y` (the illustration's fade and its mirror symmetry are built on an axis through the middle); dropping the mirror for the reference's fixed bend (the bend's sign is the aspect's `courbure`, drawn by the system: mirrored, a comet bends the same way relative to its tail whatever its side, which costs nothing to undo).

## Consequences

The rule is written in the page of the map's rendering (`docs/systemes/carte-spatiale/rendu.md`, the comet's pose) that cites this decision.
