# AD-71 — Graph layout

## Status

In force.

## Context

Binds: `disposition.ts`, E-11 (graph), AD-42.

Prevents: a layout that betrays the nodes a reader cannot see; a dependency for forty lines.

## Decision

The layout is a pure browser function (`disposition.ts`, no dependency), deterministic: it starts on a circle in title then id order, then runs 300 iterations of force-directed placement (repulsion between nodes, attraction along links). It is applied only to the graph the server returned, so nodes a reader cannot see have no influence on what that reader sees. On screen, each node takes its own cell of a grid (150 × 70 px), so two nodes never overlap.

## Rejected options

A graph library; storing the layout (a GM's positions would betray hidden nodes).
