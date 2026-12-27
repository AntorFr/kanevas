# AD-sourcesys-1 — The system source is a read, never a copy

## Status

In force.

## Context

Attaching, detaching or changing a universe's system must change what is active at once and write nothing.

## Decision

`elementsActifs` reads its fourth source in the same `EXISTS` over `elements_agentiques_imports`: `i.systeme_id = (SELECT systeme_id FROM univers WHERE id = ?)`, re-read at each call. Attaching a universe to another system, or detaching it, changes the result of the next call. The wider-wins rule is applied once, in the function, across the two import sources. `ouEstActif` is its inverse; the chip `{systeme: {id, nom, nbUnivers}, visibilite}` of an added element comes from `importsSysteme`, `nbUnivers` being the count of universes attached, read under the administrator's instance right.

## Rejected options

A materialised « active here » that drifts when a universe changes system.
