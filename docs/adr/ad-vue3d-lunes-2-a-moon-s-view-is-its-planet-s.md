# AD-vue3d-lunes-2 — A moon's view is its planet's whole scene

## Status

In force.

## Context

Binds: AD-vue3d-3 (amended: no longer « this moon alone »), AD-vue3d-lunes-1.

Prevents: a moon whose sisters disappear when it is clicked; a moon's view that places its sisters elsewhere than the planet's view does; a moon of rank 5 or more seen alone.

## Decision

`Vue3D` looks the moon up by its `rang` among **all** of `mere.lunes` (sorted by `rang`; no `slice`), and `placerLunes` over all of them gives every place, the same as in the planet's view. The viewed moon keeps AD-vue3d-3's drawing (its own sharp maps, the full body shader, the second pass); every other moon of the planet drawn (AD-vue3d-lunes-1's count) is a moon of the planet's pass, at its place, with its 128 maps, lit and shadowed as in the planet's view. All of them, the viewed one included, cast their shadow on the planet. A moon of the first pass **nearer the camera than the viewed moon covers it**: the second pass multiplies its alpha by what the nearer moons leave of the pixel (the shader tests them, taken into the moon's frame as the camera is). The pure part is one function of `vue-3d.ts`, `lunesDeScene(places, indice)` → `{ corps, autres }` (`indice` the viewed moon's index in the sorted list, `corps` its place, `autres` the others drawn, nearest the planet first, at most `LUNES_MAX` − 1), so the choice is tested without WebGL. Loading: the planet's sharp maps, then the viewed moon (128 then 512 in the dialog, 512 in the panel, as today), then the other moons' 128 maps, drawn as soon as they are in; the panel's fade-in still waits for the viewed moon's sharp maps and the sky only (AD-vue3d-2). A moon whose planet is not of a planet's kind, or unknown, is still seen alone (AD-vue3d-3).

## Rejected options

the other moons as shadows only (rule 4 asks them drawn); a third pass per sister (24 passes again).

## Consequences

The rule is written in the page of the system map (`docs/systemes/carte-spatiale/systeme.md`, E-23) that cites this decision.
