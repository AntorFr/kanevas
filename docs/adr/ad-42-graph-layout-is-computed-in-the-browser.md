# AD-42 — Graph layout is computed in the browser

## Status

In force. The algorithm is AD-71.

## Context

Binds: E-11 (graph).

Prevents: a layout stored on the server that would betray hidden nodes.

## Decision

The positions of the nodes of a graph are computed in the browser from the graph the server returned. The server stores no position for a node.

## Consequences

The GM does not move a node. Which function lays out the graph is AD-71.
