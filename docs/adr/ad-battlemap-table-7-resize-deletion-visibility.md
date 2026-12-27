# AD-battlemap-table-7 — Resize, deletion, visibility

## Status

In force.

## Context

Decision of the battlemap tool about play at the table: the table state, the fog, the live stream and the display. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

The editor's resize (`PATCH /:cid`, AD-battlemap-editeur-2) calls `redimensionner_etat` in the same transaction as the document change: the bitmap is extended with hidden cells or cropped (the origin is the top-left cell), `vue` is clamped, and a token whose footprint would leave the map refuses the whole change with `limite_depassee` (`champ` = `taille`, « Des éléments sont hors des nouvelles limites. »). Deleting a map removes its table and owners (`ON DELETE CASCADE`, and `effacer` for the tool's data); the E-10 confirmation names them. A hidden map: no read, no stream, no table for a player.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
