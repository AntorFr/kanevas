# AD-7 — Attachments

## Status

In force.

## Context

Sheets carry images and documents of any size. Putting the bytes in the database would bloat it; serving them from a static path would bypass the permission model.

## Decision

The bytes of a file live on the volume's disk, never in the database and never behind a static path. A route that rechecks the reader's permissions is the only way to read them. A file is a media library file (AD-111) referenced by the section; its own visibility says whether a player may read it. The size limit is the one instance setting `fichiers_max_mo` (default 75 MB, 1 to 500), shared with sounds and map backgrounds; a file over it is refused with 413 `fichier_trop_lourd`.

## Consequences

Storage goes through `services/stockage.ts` (AD-65). Reading goes through the files route (AD-36, AD-37). A file with no row cannot be reached: its disk name is random (AD-35).
