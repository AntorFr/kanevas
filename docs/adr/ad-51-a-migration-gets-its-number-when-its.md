# AD-51 — A migration gets its number when its slice merges

## Status

In force.

## Context

Slices are built in parallel; two of them would otherwise choose the same number.

## Decision

A migration is numbered when its slice merges; migration order is merge order. Numbers announced before are provisional and reassigned if another slice merges first.

## Consequences

A slice's documents name its tables, not a number, until the merge.
