# AD-etoiles-2 — The inputs are given to the core as plain data; the core owns the decision; every reader gets the same exclusions

## Status

In force.

## Context

Binds: AD-138, AD-147 (defaults), G-4.

Prevents: zone geometry duplicated in Rust, and a hidden system betraying itself by a draw that differs by reader.

## Decision

the geometry of zones (polygons, ranges of hexagons: `forme.ts`, `contient`) stays in TypeScript, which is its only owner. For a block the service gives the core `densites`, nine reals (the nine candidate hexagons `dq, dr ∈ 1..3`, row-major, each the density of `densiteHexagone` at the caller's level — unchanged rule, lowest readable zone, else the galaxy's `densite_defaut`) and `exclus`, nine booleans. `exclus[i]` is true when the candidate is a defined system **not promoted** (`promu` = 0) or one of its six neighbours — the `DIRS7` of `tropProche` — whoever the reader and whether or not the system is secret: the exclusions come from `swn_systemes` unfiltered, so the MJ and a Player see the same draw around it (a promoted system was itself drawn there, so it excludes nothing: anchoring it moves no neighbour, AD-141). Éneria's `forces` and `zone_etendue` are not inputs (AD-138: a forced hexagon is a defined system, an extended zone a zone). The core returns for the block `null` or `{ q, r, taille, lettre }`. One call per block; a rectangle is a loop of calls.

## Rejected options

the core taking the zones as JSON — a second implementation of containment (AD-139's drift in miniature); the TypeScript comparing `t` itself — the core would no longer decide (AD-140).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
