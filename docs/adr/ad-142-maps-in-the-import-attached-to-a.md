# AD-142 — Maps in the import, attached to a sheet, with a text

## Status

In force.

## Context

Binds: `cartes`, E-11, E-9 (block « Cartes »), E-18, B-112, B-88.

Prevents: maps imported as notes; a map that does not say whose it is.

## Decision

`PUT /cartes/:cle` (multipart: `titre`, `visible`, `fiche` (a key or null), `texte`, then `fond`) assures one illustrated map; the import creates illustrated maps only (any other `forme` is a 400). It is idempotent (same fields and same background SHA-256 → `inchangee`) and counted under the nature `cartes`. A map attaches to at most one sheet (`fiche_id`, set to null when the sheet goes). The text is Markdown with GM blocks rendered by the shared renderer (AD-96, AD-114): `texte_public` is written with `texte`, a player is served `texte_public`, and `[[…]]` links are not active there. On the screens a text write carries the version read; a stale one is a 409 `carte_modifiee` (AD-59). The import is guarded by the map's fingerprint alone (412, AD-140) and does not see `version`. On import, `fiche` absent leaves the attachment and `null` detaches it; a new map without `fond` is created without a background (`GET /cartes` gives its SHA-256 as null); `fond` absent on an existing map leaves the background, so a script compares the SHA-256 and resends only a changed image. An unknown sheet key is a counted 400 `invalide` with `champ: fiche`, nothing written.

## Rejected options

The background taken from the media library (the separate storage of AD-69 and its visibility hold); a map deleted by the import (maps are not deleted by it).
