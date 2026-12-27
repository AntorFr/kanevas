# AD-39 — A GM's player mode can only restrict

## Status

In force.

## Context

A GM wants to check what the table sees. A mode that added rights would make the check meaningless.

## Decision

Player mode reads as a player **who authored no section**: it can only remove what the GM sees, never add. It is computed by the service from a `mode` parameter, never by the browser. Writes the mode changes are refused as for a player.

## Consequences

Every read of a sheet, map or search takes the mode into account; a GM in player mode on a hidden map gets `refuse` with `detail: 'mode_joueur'`.
