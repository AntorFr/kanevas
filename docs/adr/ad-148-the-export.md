# AD-148 — The export

Status: in force; detailed by AD-export-1.

## Context

A copy of a universe assembled from one call per sheet is slow and mixes instants.

## Decision

`GET /api/v1/univers/:u/export` streams NDJSON from one read transaction: a header line, then sheets, files and maps in their read forms with fingerprints. `GET …/fichiers/:cle/contenu` serves a file's bytes under the file's visibility. The export holds no rule of its own about what a reader sees.

## Rejected options

- One JSON document: the whole universe in memory.
- Files inline: hundreds of megabytes per session.

## Consequences

See AD-export-1 for the shape and the snapshot, and `docs/systemes/api/synchro.md`.
