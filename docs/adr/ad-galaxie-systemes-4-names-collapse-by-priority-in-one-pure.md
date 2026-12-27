# AD-galaxie-systemes-4 — Only a defined system carries a name on the galaxy

## Status

In force.

## Context

Binds: AD-rendu-9, AD-carte-4.

## Decision

On the galaxy, a defined system's name is the text of its SVG group (`Carte.tsx`), drawn to the right of its point (`x + 0,55 × s`, `y + 0,3 × s`) and shortened by `abreger`; a drawn star carries **no name** on the map (its panel says « Étoile : classe <label> »), so no collision between names is decided and no pure file does it. The « Noms » switch (`noms`) shows and hides the names of the systems. The zone names keep their anchor and are kept only when their rectangle lies inside the zone.

## Rejected options

hiding every name below a threshold (a defined system must keep its name while a drawn one yields).

*Amended:* a zone's name is written only for a zone not shown at the opening, at its anchor, whatever its rectangle. Nothing places the names of the systems: two of them can overlap.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
