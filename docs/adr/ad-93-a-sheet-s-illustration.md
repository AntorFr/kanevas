# AD-93 — A sheet's illustration

## Status

In force.

## Context

The sheet list must show thumbnails and each sheet may carry an optional illustration.

## Decision

A sheet has **at most one** illustration: a media library image file (AD-111) referenced by `fiches.illustration_fichier_id`. It is visible if the sheet **and** the file are readable (`peutVoirFiche` with actual permissions, no mode parameter, and `fichierLisible`); a player who sees the sheet but not the file reads « Image réservée au MJ. » in the header and gets the fallback thumbnail in the grid. **Only the GM** sets, replaces or removes it. The type is determined by the server from the signature (PNG, JPEG, GIF, WebP, AD-66); any other content is refused, nothing written. Permission is checked before reading the stream and again in the writing transaction; the replaced file stays in the library. **No server-side image processing**: the original is served, the browser crops it (`object-fit: cover`) in a fixed frame and the grid loads images as they approach (`loading="lazy"`).

Routes (under `/api/univers/:id/fiches/:fid`): `PUT …/illustration` (multipart to add, or `{fichierId}` to choose) and `DELETE …/illustration` (204, even if there was none). The bytes are served by the files route (`GET /fichiers/:fid?v=<jeton>`). Errors: unknown or invisible sheet → 404 with the body of an unknown id; someone who sees the sheet without being a GM → 403 on `PUT` and `DELETE`; empty file → 400 `fichier_vide`; unrecognised signature → 400 `pas_une_image`. The list and the sheet return `illustration: null` or `{jeton}`; the token is opaque (the disk name, changing with each replacement) and only builds the address `…/fichiers/<id>?v=<jeton>`. **Cache**: with the current token, `Cache-Control: private, max-age=31536000, immutable`; without it or with a stale one, `private, no-store`.

## Rejected options

A thumbnail derived from the first attached image (it would take the section's visibility rather than the sheet's); an illustration configurable by audience (a second who-sees-what); a linked table (an entity for a cardinality a column carries); server-side resizing (a native dependency and a second copy, for a gain that caching and `lazy` already give on the local network); `no-store` unchanged (the grid would download everything on each visit); the token in the address without a permission check (the route always rechecks); an illustration-specific size ceiling.

## Consequences

A grid of 100 sheets downloads each image once per browser. Removing the illustration never touches an attachment.
