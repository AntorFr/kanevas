# AD-battlemap-editeur-5 — Reads, filter and usage

## Status

In force.

## Context

Decision of the battlemap tool about the composed-map editor and the Rust core `battlemap-core`. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

`filtrerPourJoueur` of the core is called by `lireCarte` for every caller who is not a GM outside Player mode (AD-156): GM-only layers and their floors / walls / elements, elements of a GM-only asset, and `fiche_id` of a sheet the caller cannot read (AD-64, the id is dropped) are absent; the answer carries no count of what was removed. A removed asset leaves its `asset_id` in the document; the editor draws « Asset retiré » for the GM and a player's filtered read drops the element. `usagesAsset(db, universId, assetId)` (AD-battlemap-assets-3) reads every document of the universe through the core's `compterUsages` and answers « Utilisé sur N cartes » (a map counts once).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
