# AD-cometes-1 — The tail is the core's top view of the comet, turned by the browser, or traced while it is not there

## Status

In force.

## Context

Binds: B-116, AD-rendu-1, AD-carte-4.

Prevents: a tail that always points the same way whatever the star, a tail that ends in a cut, a label on a tail.

## Decision

A comet's tail is the core's picture: `aspectDessus(astre)` (`ciel-systeme.ts`) is the aspect the core draws the comet's **top view** from (`vue: "dessus"`, a view the editor does not offer), asked as the sprite `cleDessus(cle)` (`dessus|<cle>`, apart from any picture of the body itself). `vignetteComete(orbite, transition, echelle)` gives its size on screen: `hauteur` is `UT · loupe`, never under 64 px, `largeur` that times a factor from 1,35 near the star down to 0,55 from about the transition circle on (1 without a transition); the head sits at `TETE_COMETE` = 0,1 of the width, at mid-height. The canvas draws the picture rotated about the head onto the direction star → comet (away from the star), mirrored when `retourneVignette(traine, courbure)` says so, with `sensDeTraine` (`carte-geometrie.ts`) giving the side the dust bends to. While the picture is not there, **`traceComete(x, y, ux, uy, traine, aspect, k)`** traces it: a dust tail bent toward the side of the orbit already run and a straight thin gas tail, both fading to nothing at their end, and a head of the comet's own colour, from the aspect keys `longueur`, `ouverture`, `courbure`, `tete`, `poussiere`, `gaz`, `couleur`, `force_poussiere`, `force_gaz` (the reference's defaults otherwise); its scale is `echelleComete(orbite, transition, echelle)`. `obstaclesDeTrace(x, y, trace)` turns each tail into a `queue` obstacle of `placerEtiquettes` (the chord from the head, 2 px wide at the head and as wide as the tail at its end), so a label never lands on a tail. The selection ring is `ANNEAU_COMETE` = 11 px.

## Rejected options

a vector tail replacing the picture (the picture already carries a streaky gas tail and a curved dust tail, and `-aspects-reliefs` owns their look; the filament only stresses its direction); changing the core to take a direction (the picture would then differ between the map and the illustration, and the core is not touched by this slice).

*Amended:* a tail is an obstacle only of the labels that may hide: a star's or a planet's name with no free place, a cloud's name and the « zone de transition (sauts) » legend may lie on it (AD-carte-4).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
