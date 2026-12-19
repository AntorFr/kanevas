# AD-crateres-3 — Craters are relief only: they move the height, never the colour, and the light models them

## Status

In force.

## Context

[`kanevas-moteur-crateres`] Binds: AD-carte-1 (« the relief bends the normal by the slope of the height »), AD-crateres-2.

Prevents: black floors on a body in full light, a 3D view and a photograph that model the craters differently.

## Decision

on `rocheux`, the craters' height (list and layer) goes into `relief` as before (`× 0.6 × profondeur`) and **no longer into the colour's ramp** (the reference's `+ cr × 0.8` goes); on ice, the craters' height goes into `relief` (`× 0.5 × cratere_glace`) and the colour loses the reference's `(1 + cr × 0.6)` and its dark floors (`1 − 0.8 × fond × cratere_glace`). The colour of a crater's floor is the ground's around it; the bowl reads by the slope shading the lighting already gives (the wall turned from the light darker, the one facing it lighter), in `calque_sous` and in the 3D view's projector, which ports it and needs no change (the maps carry the slope). Measured: on the lit side (the pixels whose light is full), the mean luminance of the crater floors is at least 0.85 of the mean luminance of the ring just outside them, on a `rocheux` body and an icy body with `cratere_glace` 1; near the terminator of a thumbnail lit from the side (`dessiner_astre` with `angle` 0), where the light grazes, the half of each large bowl on the light's side (its wall turned from the light) is darker than the other half.

## Rejected options

cast shadows of the rims (the light would enter the surface, which is light-free so that one surface serves the picture and the 3D view's maps; a channel more in the maps); keeping a lighter floor tint (the brief asks no floors darker or lighter than their ground, the light alone).

## Consequences

The sheet of the slice, before and after, is `docs/maquettes/crateres.md`; the table of aspect keys (`docs/systemes/carte-spatiale/rendu.md`) says what `cratere`, `crateres_nombre` and `cratere_glace` mean since render version 5.
