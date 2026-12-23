# AD-rendu-1 — Geometry of the drawing is pure functions of the browser; no size depends on the zoom

## Status

In force.

## Context

Binds: B-113, B-115, AD-carte-3, AD-carte-4.

Prevents: a body that grows when the user zooms, a label hidden by a corona, a layout only a screenshot can check.

## Decision

`frontend/src/outils/swn/galaxie/carte-geometrie.ts` holds `rayonAstre(taille, ecartOrbite, genre, ajuste)` (signature refined by AD-echelle-1; a body is at most about half the spacing between two orbits, with a readable floor in pixels; a star is a modest disc; the corona is a drawn halo, never part of the radius), `pointsDeSaut`, `reperesReference`, `trajectoireDeComete` (an ellipse from the perihelion, the star at a focus, in the sense of its settings); the sky, the rocks and the comet's tail are in `ciel-systeme.ts` (`rochersDeCeinture`, `nuageDe`, `traceComete`). Each is pure (no DOM, no clock, no random without a seed passed in) and tested on literal values; `placerEtiquettes` (AD-carte-4) takes the new halos and the arrows as `obstacles`.

## Rejected options

scaling the sprite in the canvas by the zoom — it is the very defect.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
