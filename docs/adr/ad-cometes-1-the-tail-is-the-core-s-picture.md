# AD-cometes-1 — The tail is the core's picture turned by the browser; its length is a pure function of the distance to the star

## Status

In force.

## Context

Binds: B-116, AD-rendu-1, AD-carte-4.

Prevents: a tail that always points the same way whatever the star, a tail longer than `longueur` or one that ends in a cut, a length that follows the zoom.

## Decision

`queueDeComete(comete, etoile, longueurAspect)` in `carte-geometrie.ts` takes the world places of the comet and of the star it turns round (its `etoile_rang`, the main one by default) and returns `{ dx, dy, longueur, rotation }`: `(dx, dy)` the unit vector **from the star to the comet** (the tail points the way the light blows: away from the star; `(0, −1)`, straight up, when the two places coincide), `longueur = max(QUEUE_MIN_U, QUEUE_MAX_U · longueurAspect / (1 + d / (2 · U))) · U` world pixels, `d` the distance in world pixels, `longueurAspect` the aspect's `longueur` bounded to [0,1; 1] (default 0,55, as the core), `QUEUE_MAX_U = 4` and `QUEUE_MIN_U = 0,25` (orbit units: constants of the file), so the tail strictly shortens as the comet moves out until its floor; `rotation` is the angle that turns the picture's own tail direction (`atan2(0,6; −sens · 0,8)`, the core's, `sens` of the aspect) onto `(dx, dy)`. The canvas draws the comet's sprite **rotated by `rotation` about its head** (the head's offset, `decalageDe`, turns with it) and fades the tail to nothing at `longueur` with a gradient mask along `(dx, dy)`; the canvas then adds a thin tapering filament along `(dx, dy)` up to `longueur` (a triangle with a gradient, in the aspect's `couleur`), so the tail reads at any size and never ends in a cut. `queuesComete` (the `queue` obstacles of `placerEtiquettes`) takes the same direction and length, so a label never lands on a turned tail. **The length on screen** is the geometry's `longueur` times the fit, **plus a readable base of 48 px** (`LONGUEUR_BASE_QUEUE_PX` in `CarteSysteme.tsx` = 12 px of coma + 32 px of tail + 4): the tail is never hidden by the coma, and at least 32 px of it show beyond it at 1440 px as at 390 px; the fade of the picture is bounded to the picture's own square (95 % of the way from the head to its edge) so it reaches nothing before the square ends. Sizes are world pixels (orbit units × `U`), never multiplied by the zoom (AD-rendu-1).

## Rejected options

a vector tail replacing the picture (the picture already carries a streaky gas tail and a curved dust tail, and `-aspects-reliefs` owns their look; the filament only stresses its direction); changing the core to take a direction (the picture would then differ between the map and the illustration, and the core is not touched by this slice).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
