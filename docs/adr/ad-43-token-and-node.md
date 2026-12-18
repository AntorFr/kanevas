# AD-43 — Token and node: a single elements table, with shape imposed by the map type

## Status

In force.

## Context

Binds: `elements_carte`, E-11.

Prevents: two tables for two shapes of the same fact (a sheet placed on a map).

## Decision

A token of an illustrated map and a node of a graph are rows of the same table, `elements_carte` (map, sheet, `x`, `y`). The shape of the map, fixed at its creation, imposes the shape of the row: an illustrated map carries elements with a position, a graph elements without one.

## Consequences

The limits and the uniqueness of a sheet on a map are AD-72; the position is AD-70.
