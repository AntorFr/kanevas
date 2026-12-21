# AD-rendu-5 — The background is deterministic and derived, drawn in tiles; it carries no data

## Status

In force.

## Context

Binds: B-115, B-117, AD-etoiles-6.

Prevents: a background that moves at each load, a cost proportional to the galaxy, a tint that reveals a system.

## Decision

`frontend/src/outils/swn/galaxie/fond-etoile.ts`, pure: the starfield of a system map is drawn from `hash32(clé + ':' + tuile)` (a few hundred grains by tile, parallax of a tenth of the pan, the system's `voile` as a tint); on the galaxy, **dust tiles and the colour veils** follow the levels of the reference map's behaviour (detail veils of three, then two, then one by tile as the zoom goes out; large regions in tiles of 3200 px fading in under the middle zoom) — the numbers of the inventory are constants of this file, named and tested at the three levels (zoom in, middle, out). The ambience of a zone comes from its `couleur`, never from a hidden system: a veil takes the tint of a **zone the reader reads** and of no other (a zone the reader cannot read colours nothing), and the hexagon-level masks of AD-masquer-1 stay the only decision about secrets. A reader sees the same tiles at the same zoom (no reader-dependent random).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
