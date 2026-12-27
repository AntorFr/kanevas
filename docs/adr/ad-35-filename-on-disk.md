# AD-35 — Filename on disk

## Status

In force.

## Context

An original filename may contain directories, odd characters or a name another file already has.

## Decision

The file is stored under a UUID (`fichiers.disque`, unique). The original name is only metadata (`fichiers.nom`, 1 to 200 characters, no directory) and is used for display and for the download name.

## Consequences

No path traversal, no collision, and no address that can be guessed from a name. A disk file without a row is unreachable.
