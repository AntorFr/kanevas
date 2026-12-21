# AD-vue3d-4 — Moons to scale and a softer ring shadow, as constants of `vue-3d.ts` set on a board

## Status

In force.

## Context

Binds: AD-vue3d-3, E-23 (System).

Prevents: moons as big as half their planet next to it, a ring that turns into a black hole on the night side, numbers that drift with no picture to judge them by.

## Decision

`placerLunes(p, tailleMere, lunes)` gives each moon a radius `rayon = clamp(taille / tailleMere, RAYON_LUNE_MIN, RAYON_LUNE_MAX)`, with `RAYON_LUNE_MAX` = 0.10 (never more) and `RAYON_LUNE_MIN` the floor that keeps a small visible disc; the first moon's centre at `LUNE_PREMIERE` radii from the planet's (at least 1.5 beyond the ring's outer edge, `ro + 1.5`, with a ring), each next one farther by a gap that grows (`ecart(k) = LUNE_ECART × LUNE_CROISSANCE^(k−2)`, `LUNE_CROISSANCE` > 1); bearing and plane unchanged, the four nearest (`LUNES_MAX`). The planet view's start distance is `distanceDepart(anneau, lunes)` (`lunes` : the placed moons, their `centre` and `rayon`): the photograph's (`distanceInitiale`) or, when the planet has moons, `max(distanceInitiale, (a₁ + r₁) / (0.9 × tan(CHAMP / 2)))` — the nearest moon's edge at 0.9 of the half-height, no farther (`a₁`, `r₁` its distance to the centre and its radius; a moon may then be a small disc at first sight); `DISTANCE_MAX` becomes the larger of 30 and the distance that frames the farthest drawn moon. The ring: the body's shadow on it takes at most `OMBRE_ANNEAU` ≤ 0.80 of the light (was 0.92) with a penumbra `PENOMBRE_ANNEAU` pixels wide (was one); the night side of a ringed body gets a faint light from the ring's lit face, `LUEUR_ANNEAU` × the ring's mean colour × its opacity, on the points that face it. These constants are exported by `vue-3d.ts` and written into the shader's source by `vue-3d-gl.ts` (never a second number in the GLSL). Their values are set on the **board** `docs/maquettes/e23-vue3d-planche.html` (Monsieur, 17/12): about ten planets — with no moon, one, four, a ring seen open and nearly edge-on, a night side under its ring, the four main families —, each « before » (`main` at v0.65.0) and « after », captured at the same pose by `scripts/planche-vue3d.mjs` (Playwright in the stub mode, WebGL2 on SwiftShader, reduced motion, JPEG beside the page under `docs/maquettes/e23-vue3d-planche/`), the page naming each planet's aspect and the constants' values. The script is a tool, never a test (not in `outillage`).

## Rejected options

real proportions (moons of 1 to 5 % at 6 to 60 radii: invisible at any distance that shows the planet); a floor in pixels (the canvas's size changes from the panel to the dialog: a ratio keeps one scene). *Amended by `kanevas-vue3d-lunes` (2026-12-20): every moon is placed, the scene draws up to `LUNES_MAX` = 24 (AD-vue3d-lunes-1), and a planet's view goes back to `distanceMaxPlanete`, which frames its farthest moon (AD-vue3d-lunes-4); the constants of size and spacing keep their values.*

## Consequences

The rule is written in the page of the system map (`docs/systemes/carte-spatiale/systeme.md`, E-23) that cites this decision.
