# AD-rendu-5 — The background is deterministic and derived, drawn in tiles; it carries no data

## Status

In force.

## Context

Binds: B-115, B-117, AD-etoiles-6.

Prevents: a background that moves at each load, a cost proportional to the galaxy, a tint that reveals a system.

## Decision

`frontend/src/outils/swn/galaxie/ciel-galaxie.ts` (the galaxy) and `ciel-systeme.ts` (the system). The galaxy's sky is drawn from a seeded stream per tile (`Ciel`, seed `hash32('galaxie-' + id)`): **dust tiles and the colour veils** follow the levels of the reference map's behaviour (detail veils of three, then two, then one by tile as the zoom goes out; large regions in tiles of 3 200 px fading in under the middle zoom) — the numbers are constants of this file, named in `docs/systemes/carte-spatiale/rendu.md`. The system's sky is one fixed tile of 1 024 px with 900 stars (`etoilesDuFond`, `rng(7)`: the same tile for every system), repeated and following the pan at `PARALLAXE_FOND` = 0,15, the system's `voile` a tint over it. The ambience of a zone comes from its `couleur`, never from a hidden system: a veil takes the hues of a **zone the reader reads** and of no other (a zone the reader cannot read colours nothing), and the hexagon-level masks of AD-masquer-1 stay the only decision about secrets. A reader sees the same tiles at the same zoom (no reader-dependent random).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
