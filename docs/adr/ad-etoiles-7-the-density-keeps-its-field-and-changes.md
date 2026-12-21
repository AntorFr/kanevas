# AD-etoiles-7 — The density keeps its field and changes its meaning; existing galaxies are converted once

## Status

In force.

## Context

Binds: `swn_galaxies.densite_defaut`, `swn_zones.densite`, migration.

## Decision

`densite` is now the chance that a block holds a star when its candidate hexagon lies in that zone (before: the share of hexagons holding a system). New galaxies take the core's `DENSITE_DEFAUT` (the service reads it; the column keeps its DDL default, which is no longer used — a table rebuild for a default is not worth it). One migration (numbered when the slice merges, AD-51) sets `densite_defaut = DENSITE_DEFAUT` for the galaxies still at the former default `0.2` and leaves every other value (and every zone) as the GM wrote it. Every drawn star of every existing galaxy moves — the epic's decision 1 (AD-148: « a galaxy created before the change takes version 1 »); defined systems and their routes do not.

## Rejected options

a conversion formula for zone densities — a hand-set density has no faithful image under the new meaning.

## Consequences

one `UPDATE`, no stored data derived from the draw.
