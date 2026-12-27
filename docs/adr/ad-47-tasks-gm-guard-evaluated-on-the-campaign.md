# AD-47 — The tasks' GM guard is evaluated on the adventure's universe

Status: in force.

## Context

A task route receives the id of an adventure sheet and the universe of the path. An identifier supplied by the caller must never decide the right.

## Decision

The GM guard (`exigerMJDeAventure`) reads the universe of the adventure sheet itself. A player, a GM of another universe, an unknown id and a sheet that is not an adventure all get `introuvable`. The route also checks that the path's universe is the adventure's. The service takes no `universId`.

## Rejected options

A `universId` parameter on the service: a caller could name a universe it manages while pointing at another's adventure.

## Consequences

The number and the existence of a task never appear in an answer to a player.
