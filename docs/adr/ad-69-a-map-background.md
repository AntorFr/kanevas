# AD-69 — A map background

## Status

In force.

## Context

Binds: E-10, E-11, E-5 (« Limites »), `services/cartes.ts`, `services/stockage.ts`, AD-7, AD-40, AD-65, AD-66.

Prevents: a background of several GB that freezes the browser; a map that borrows the media library and its visibility.

## Decision

A map background is an image (PNG, JPEG, GIF, WebP, recognised by the signature of its first bytes as in AD-66; any other file is refused) of at most the instance setting `fichiers_max_mo` (1 to 500 MB, 75 by default, the same limit as every file; beyond it 413 `fond_trop_lourd`). It is written through `stockage.ts`. Replacing it writes the new file, changes the row, then deletes the old one; there is no removal without replacement. It is served through `GET /api/univers/:id/cartes/:carteId/fond`, which rechecks map readability on every request (the account's actual permission, no mode), with the headers of AD-66. A background has a storage of its own and does not go through the media library.

## Rejected options

Reusing the attachment deposit (a map has no section or secret to carry); no size limit.

## Consequences

The limit is set on E-5 and read by every upload check; backgrounds already posed stay when it is lowered.
