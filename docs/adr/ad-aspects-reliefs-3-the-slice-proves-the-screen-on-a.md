# AD-aspects-reliefs-3 — The slice proves the screen on a neutral fixture, and the producer's conversion stays outside

## Status

In force.

## Context

Binds: AD-131, AD-rendu-3, B-114.

Prevents: reference names or values in the public repository, a screen test that judges the style.

## Decision

`non_rendu` of the atlas import no longer lists any key of this slice (a Node test through `inject` on an atlas whose bodies carry each key); the fixture is a neutral atlas written for the test (`fixtures/`, invented names, no value of the reference), the screen test opens E-23 on it and checks that the sprite of a body carrying `couleur_nuages` is not the sprite of the same body without it (the cache key moves with the aspect, AD-aspects-socle-1) and that the illustration window opens on the same pixels as the map's sprite at the same size. How the keys look is the recipe's (B-123).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
