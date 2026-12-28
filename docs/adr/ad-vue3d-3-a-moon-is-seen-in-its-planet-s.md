# AD-vue3d-3 — A moon is seen in its planet's scene: the moon at the centre, the planet large behind it, one star

## Status

In force.

## Context

Binds: AD-vue3d-4, AD-carte-2 (a moon's photograph with its `mere`).

Prevents: a moon floating alone, a second scene that places the moon elsewhere than its planet's view does.

## Decision

for a moon of a planet's kind whose planet is of a planet's kind (`entreeScene`'s rule), `PanneauCorps` passes `Vue3D` the planet (`mere`: its maps' input and its moons, `Lune3D[]`) and the moon's rank among them. The scene is the planet's, in its frame (+z toward the planet's photograph's viewer), lit by the planet's light (`parametres.lumiere`): the planet at the origin, radius 1, with its ring, and **this moon alone** at its place by `placerLunes` (AD-vue3d-4). The camera orbits the moon (`Orbite` gains `centre: V3` and `echelle`, the moon's radius; `camera` looks at `centre`), at 1.35 to `min(30, (a − 1.5) / r)` moon radii (`a` the moon's distance to the planet's centre, `r` its radius), so it never passes the planet: **the moon is always nearer than the planet**. The start pose is the moon's photograph's: the moon at the middle as large as a body in its photograph (`distanceInitiale(false)` in moon radii), the planet's centre toward the bottom right of the frame. It is drawn in **two passes into the same picture** before the finish: the planet's pass (sky, planet, ring, the moon's shadow on them), then the moon's pass, the full body shader on the moon's own maps (clouds, air, night lights included) with the camera taken into the moon's frame (`(position − centre) / r`), no sky, its coverage as alpha, the planet as the sphere whose shadow it may fall in. The moon's maps are 128 then 512 (`COTE_NET_3D`); the planet's 512. A moon whose planet is not of a planet's kind, or unknown, is shown alone as today.

## Rejected options

the moon in a moon slot (no clouds, no air: worse than today's view of it); the moon as the main body and the planet in a slot (the planet would lose its ring and clouds). *Amended by `kanevas-vue3d-lunes` (2026-12-20): every other moon of the planet is drawn at its place too, a moon of any rank is in its planet's scene (AD-vue3d-lunes-2), and the start pose keeps the camera at `distanceInitiale(false)` moon radii, the planet as large as its distance makes it (AD-vue3d-lunes-3).*

## Consequences

The rule is written in the page of the system map (`docs/systemes/carte-spatiale/systeme.md`, E-23) that cites this decision.
