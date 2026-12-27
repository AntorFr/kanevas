# AD-65 — File storage and upload

## Status

In force.

## Context

Uploads must never leave a half-written file nor a row without bytes.

## Decision

`services/stockage.ts`, which knows no section, writes a stream to `<db dir>/attachments/tmp/<uuid>` then renames it to `attachments/<uuid>` (same volume); it also reads as a stream and deletes. `tmp/` is emptied at startup. Map backgrounds (`services/cartes.ts`) go through it too. `ajouterFichier` (AD-117) is the one upload function of the screens: it checks the right before reading the stream and again in the writing transaction; a failure or a cancellation writes neither row nor file. An empty file is refused. A section holds at most 100 attached files. The size limit is `fichiers_max_mo`.

## Rejected options

Base64 in JSON (memory, 33 % overhead).

## Consequences

Only `services/` writes `fichiers*`; a file with a row always has its bytes.
