# AD-vue3d-lunes-3 — A moon starts zoomed as a body alone; the planet is where the scene puts it

## Status

In force.

## Context

Binds: AD-vue3d-3 (amended: its start pose), AD-vue3d-lunes-2, `distanceInitiale`, `distanceMaxLune`.

Prevents: moons seen from afar (the former `poseLune` backed the camera off, up to `distanceMaxLune`, to fit the planet large in the bottom right); a planet scaled or moved to fit the frame, which would break the scene's distances.

## Decision

`poseLune(centre, rayon, aspect = 4/3)` keeps the camera at **`distanceInitiale(false)` moon radii** (the moon about a third of the height, as a body alone and its photograph; bounded by `distanceMaxLune`, which it never reaches at these sizes) and turns only the lacet and the tangage (the same few Newton steps) so that the planet's centre falls toward the photograph's place, `(0.5, −0.5)` of the frame in half widths and half heights; the distance is no longer a variable of the search. If the search does not bring the planet's centre within 0.05 of that place, the pose is the camera on the moon's outer side (the lacet and tangage of the moon's own direction from the planet), the planet then behind the moon. Nothing else frames the planet: it shows as large as its distance makes it — from the start pose its apparent radius is `asin(1 / |camera|)`, falling with the moon's orbit (on a ringless planet with five moons, measured by the pure test at the aspect 4/3: against the moon's own apparent radius, between 0.7 and 1.5 for the first, between 0.35 and 0.75 for the third, at most 0.3 for the fifth, strictly decreasing with the rank). « Recentrer » goes back to this pose; the zoom range of a moon's view (1.35 to `distanceMaxLune`) is unchanged.

## Rejected options

the former backed-off pose (rule 1); the camera between the moon and its planet (the planet always behind the camera, even for the first moon); a camera distance chosen per rank (it would change the moon's size instead of the planet's).

## Consequences

The board `docs/maquettes/e23-vue3d-lunes-planche.html` (beside AD-vue3d-4's, by the same script `scripts/planche-vue3d.mjs`, its new `lunes` board, JPEG under `docs/maquettes/e23-vue3d-lunes-planche/`) shows a ringless gas giant with five moons and a ringed one with six: each moon's start pose « before » (`main` at the slice's base) and « after », and the planet's view at its farthest. It is a picture to judge, not a test.

The rule is written in the page of the system map (`docs/systemes/carte-spatiale/systeme.md`, E-23) that cites this decision.
