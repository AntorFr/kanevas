# AD-crateres-4 — `VERSION_RENDU` 4 → 5, once; every other body keeps its bytes

## Status

In force.

## Context

[`kanevas-moteur-crateres`] Binds: AD-142, AD-aspects-reliefs-1.

Prevents: two cached pictures of one body under one version, a slice that moves bodies without craters.

## Decision

every `rocheux` sphere and every icy body with `cratere_glace` changes; every cache moves with the version (AD-142). `tests/empreintes_v2.rs` takes again the digests of the bodies that carry craters (the `rocheux` and the icy body with `cratere_glace`) and keeps those of every other body, which proves that no other picture moved; the measured tests of `cratere`, `crateres_nombre` and `cratere_glace` (`rendu.rs`, `aspects_reliefs_surfaces.rs`) keep their meaning (more craters shade more, 0 erases them, depth changes the picture) and measure it on the slope's shading where they measured dark floors. A lone stone (`forme: "rocher"`) and the stones of belts and fields keep their own painter (`rochers.rs`) and their bytes.

## Rejected options

no version raise (two pictures of one body behind one cache key).

## Consequences

The sheet of the slice, before and after, is `docs/maquettes/crateres.md`; the table of aspect keys (`docs/systemes/carte-spatiale/rendu.md`) says what `cratere`, `crateres_nombre` and `cratere_glace` mean since render version 5.
