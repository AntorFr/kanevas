# AD-vue3d-lunes-1 — Every moon is placed; the scene draws up to `LUNES_MAX` = 24 moons, their maps in two texture arrays

## Status

In force.

## Context

Monsieur, 2026-12-20, four rules for the 3D view of a moon (the panel of a moon, clicked on a system's map, and its dialog): (1) it starts zoomed on the moon, as large as a body alone (about a third of the height, as its photograph), and the planet is no longer forced into the frame by backing the camera off — the camera stays at the moon; (2) the scene's distances and sizes are kept, so the farther the moon's orbit, the smaller its planet looks from the start pose; (3) every moon, whatever its rank — until this slice a fifth moon and beyond fell back to the view of a body alone, without its planet (`LUNES_MAX` = 4: `placerLunes` placed the four nearest, `Vue3D` looked the moon up among them, the shader had four moon slots), and the planet's view now draws all its moons, « Reculer » going far enough to frame them all; (4) the other moons of the same planet are drawn at their place in a moon's view, which until this slice drew the moon and its planet only. Out of this slice: the bodies' rendering (textures, craters, rings, shadows), the panel's photograph, the system map, the moons' relative size (`RAYON_LUNE_MIN`, `RAYON_LUNE_MAX`) and the spacing of their orbits (`LUNE_PREMIERE`, `LUNE_ECART`, `LUNE_CROISSANCE`), which keep their values. It amends AD-vue3d-3 and AD-vue3d-4; no route, no data, no interface element changes.

Binds: AD-vue3d-4 (amended: no longer « the four nearest »), AD-atlas-2 (24 moons per body, `MAX_LUNES` of `src/services/swn/atlas.ts`), AD-vue3d-1.

Prevents: a fifth moon that vanishes from its planet's view; a moon slot per texture unit (WebGL2 guarantees 16 units: with two cube maps per moon, four moons were the ceiling); a shader that links on a desktop and fails on a phone.

## Decision

`placerLunes(p, tailleMere, lunes)` places **every** moon it is given, sorted by `rang`, nearest first, at `distanceLune(i, depart)` (`i` its index in that order, unchanged formula); it no longer slices. `LUNES_MAX` (`vue-3d.ts`) becomes 24, equal to the atlas's `MAX_LUNES` (a test reads both); it is the most moons the renderer holds at once: the planet's view draws the `LUNES_MAX` nearest, a moon's view draws its own moon (always, whatever its rank, AD-vue3d-lunes-2) and up to `LUNES_MAX` − 1 others, nearest the planet first. `Rendu3D.chargerLunes` takes up to `LUNES_MAX` moons; their ground and slope maps (side `COTE_LUNE_3D` = 128, as today) go into **two `TEXTURE_2D_ARRAY`** textures, one for the ground, one for the slope, layer `6 × i + face` (WebGL's face order), sampled in the scene shader by the cube's own rule (the major axis picks the face, the two others the coordinates, inset by half a texel so a face never reads its neighbour); the samplers `u_lsol0…3`, `u_lrel0…3` and the branch per moon (`luneSol`, `luneRel`) go. Units: 0–3 the body's maps, 4 the sky, 5 the ring, 6 the moons' ground array, 7 their slope array — 8 of the 16 guaranteed. The per-moon uniforms (`u_lune`, `u_lr`, `u_lreg`) are arrays of `LUNES_MAX`, the size written into the shader's source from the TypeScript constant (never a second number in the GLSL, as AD-vue3d-4's constants), and the scene shader's uniforms stay within WebGL2's guaranteed 224 fragment vectors (a test counts its declarations: a `vec4`, `vec3`, `vec2`, `float`, `int` or sampler one vector, a `mat3` three, an array its size times that). Per pixel, the shader composites the planet, its ring and **only the moons its ray meets** (the sphere test first), at most `COUCHES_LUNES` = 4 of them, the nearest hits, laid far to near; every moon in the scene still casts its shadow on the planet. Memory: 24 moons hold about 19 MB of maps (two cubes of 128² × 6 × 4 bytes each).

## Rejected options

cube map arrays (not in WebGL2); one sampler per moon (the 16 units cap it at five); moons past the fourth drawn as plain discs (a moon must look like the moon it is); one pass per moon (up to 24 full-screen passes); a limit below the atlas's (a planet imported with its moons would lose some again).

## Consequences

The rule is written in the page of the system map (`docs/systemes/carte-spatiale/systeme.md`, E-23) that cites this decision.
