# AD-zonesroutes-4 — The name of a zone is placed inside its polygon by the labels' pass

## Status

In force.

## Context

Binds: B-118, AD-carte-4, AD-rendu-1.

Prevents: a name on the outline or on a neighbour, an anchor leaking a hidden zone.

## Decision

`ancreDeZone(contour | plages)` (`zones-affichage.ts`, pure) returns the anchor of the name: the point of the zone, among the centres of its hexagons (or of the cells of a grid laid over the polygon), **farthest from its edge** (the pole of inaccessibility, deterministic, ties broken by `(q, r)`), never the mean of the vertices (a concave outline puts it outside). The anchor enters `placerEtiquettes` as a body of genre `zone` (radius 0, already the lowest priority after the systems) with the systems' discs and the other zones' names as obstacles; the placed rectangle is then kept only if it lies wholly inside the zone (`rectDansZone(rect, contour | plages)`, pure, `zones-affichage.ts`), else the name collapses — it is hidden (`visible` false), as the labels of zones already do below their zoom threshold; it never moves out of the polygon. The pass keeps its own rule (AD-carte-4): a name may come back shortened with « … », and it is the rectangle of the text as placed, shortened or not, that `rectDansZone` tests. Only the zones of `zonesAffichees` are anchors.

*Amended:* only a zone not shown at the opening is named, at `ancreDeZone`, the name written at every zoom without `placerEtiquettes` nor `rectDansZone`.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
