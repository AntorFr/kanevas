# AD-ciel-3 — The hours are marks on the rim of the system, not twelve rays across it

## Status

In force.

## Context

Binds: B-115, AD-rendu-1, AD-carte-4.

Prevents: twelve lines crossing every orbit and body (the reference shows marks, not rays), a label under a corona.

## Decision

`reperesDHeure(rayon)` in `carte-geometrie.ts`, pure: for `h` in 0 to 11 the tick `{ h, x1, y1, x2, y2, lx, ly }` on the circle of radius `rayon` (12 at the top, clockwise, B-91, as the places of the bodies): a tick of `REPERE_LONGUEUR_PX = 8` pixels pointing **outward** (a quarter hour — 12, 3, 6, 9 — `REPERE_LONGUEUR_QUART_PX = 14`) and the label point beyond it (the canvas places it at `max(tick length + 8, DISTANCE_LIBELLE_PX = 26)` pixels from the tick's inner end, over the ring). The rim is the **transition circle** (`dispo.transition`, with the floor of 3 orbit units the screen already has), the halo `-habillage-sorties` draws; the marks are drawn in an SVG overlay of their own **above the canvas** (so the gas and rocks never drown them) and under the bodies (`.cs-heure`, `data-heure`, one text each, 12 of them, the existing hooks; the numbers carry a dark halo stroke), and the `heures` checkbox keeps hiding them; the labels are obstacles of `placerEtiquettes` of the kind the jump arrows are (AD-carte-4), so a name never lands on an hour. The ticks and numbers are in pixels, not scaled by the zoom (AD-rendu-1).

## Rejected options

hours on every orbit ring (clutter); hiding the marks when zoomed out (the checkbox is the choice).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
