# AD-vue3d-lunes-4 — The planet's view goes back far enough to frame all its moons

## Status

In force.

## Context

Binds: AD-vue3d-4 (`DISTANCE_MAX`), AD-vue3d-lunes-1.

Prevents: a planet with seven moons whose « Reculer » stops before the outer ones; a zoom range that grows for every planet because one planet has many moons.

## Decision

`Orbite` gains an optional `max` (the scene's farthest distance, in the body's radii); `approcher` bounds by `o.max` when present, else as today (`distanceMaxLune` for a moon, `DISTANCE_MAX` for a planet). The planet's view sets `max = distanceMaxPlanete(places)` = `max(DISTANCE_MAX, (aₙ + rₙ) / (0.9 × tan(CHAMP / 2)))`, `aₙ`, `rₙ` the distance and radius of the farthest moon drawn; `DISTANCE_MAX` keeps its value (the fourth moon of the widest ring: its formula names that rank, `distanceLune(3, departLunes({ ro: RO_MAX }))`, no longer `LUNES_MAX − 1`), so a planet with four moons or fewer keeps its range exactly. At that distance every drawn moon is in the frame whatever the lacet and the tangage (a test sweeps them). The planet's start distance is unchanged (`distanceDepart`, the nearest moon).

## Rejected options

raising `DISTANCE_MAX` to the 24th moon (about 30 000 radii for every planet, the zoom made useless); a frame that follows the moons (the camera would no longer orbit the planet).

## Consequences

The rule is written in the page of the system map (`docs/systemes/carte-spatiale/systeme.md`, E-23) that cites this decision.
