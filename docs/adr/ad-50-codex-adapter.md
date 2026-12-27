# AD-50 — `codex` adapter

## Status

In force.

## Context

The image engine is the Codex program, used under a subscription rather than a paid API key.

## Decision

The adapter runs `codex exec` as a subprocess with `danger-full-access` (the pod is the sandbox). Its credentials live in `CODEX_HOME` on the volume, outside the database. AD-90 fixes the run.

## Consequences

Credentials (`auth.json`) are put there by the instance admin (AD-codex-1 to 4 connect the engine from administration); the program never logs nor returns them.
