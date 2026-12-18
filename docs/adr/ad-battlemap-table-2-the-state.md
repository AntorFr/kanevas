# AD-battlemap-table-2 — The state (`bm_tables.etat`, version 1 of its own schema)

## Status

In force.

## Context

Decision of the battlemap tool about play at the table: the table state, the fog, the live stream and the display. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

`pions[]` (`id` a client-chosen string 1–20 `[a-z0-9-]`, unique; `nom` 1–40; `asset_id` or null; `fiche_id` or null; `x`, `y` **integer cell of the top-left corner** — a token always sits on whole cells, its footprint is the asset's `largeur` × `hauteur`, 1 × 1 for a disc or a sheet without asset —, `visible`), `brouillard` (the **revealed** bitmap: one bit per cell, row-major from the top-left, base64, `largeur × hauteur` bits; all zero at creation, so the map starts hidden), `vue` (null, or the rectangle `{x, y, l, h}` in cells the GM shares: the display fits that rectangle in its window, whatever its size), `calques_masques[]`. A token cannot leave the map (AD-163: ≤ 200 tokens, `table_pleine` otherwise). The state never carries bytes, HTML or an owner (owners live in `bm_pions_proprietaires` only).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
