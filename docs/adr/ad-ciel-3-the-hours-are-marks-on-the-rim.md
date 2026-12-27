# AD-ciel-3 — The hours are marks on the rim of the system, not twelve rays across it

## Status

In force.

## Context

Binds: B-115, AD-rendu-1, AD-carte-4.

Prevents: twelve lines crossing every orbit and body (the reference shows marks, not rays), a label under a corona.

## Decision

`reperesReference(transitionU, echelle)` in `carte-geometrie.ts`, pure: the twelve marks `{ h, x1, y1, x2, y2, lx, ly }` for `h` from 1 to 12 (12 at the top, clockwise, B-91, as the places of the bodies), in pixels from the centre at `echelle`: a tick from the orbit `T + 0,55` to `T + 0,68` (`T` the transition in orbit units, `rayonOrbite` of the main star) pointing outward, all of one length, and the label point at `T + 0,85`. The marks are drawn in the SVG of `CarteSysteme.tsx` (`.cs-heure`, `data-heure`, one text each, the existing hooks) and the `heures` checkbox keeps hiding them; a mark within 0,45 h of a jump point's hour is not drawn; the labels and ticks are obstacles of `placerEtiquettes` of the kind the jump arrows are (AD-carte-4), so a name never lands on an hour. The marks follow the scale of the map (they sit on the transition circle), the numbers keep their pixel size (AD-rendu-1).

## Rejected options

hours on every orbit ring (clutter); hiding the marks when zoomed out (the checkbox is the choice).

*Amended:* the hour marks are obstacles only of the labels that may hide: a star's or a planet's name with no free place, a cloud's name and the « zone de transition (sauts) » legend may lie on a mark (AD-carte-4).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
