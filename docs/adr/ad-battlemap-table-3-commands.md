# AD-battlemap-table-3 — Commands

## Status

In force.

## Context

Decision of the battlemap tool about play at the table: the table state, the fog, the live stream and the display. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

(closed list, applied whole or refused whole, validated by the core): `ajouter_pion`, `deplacer_pion`, `regler_pion` (name, `visible`, `fiche_id`, `asset_id`), `retirer_pion`, `reveler_rect` / `masquer_rect` (`x, y, l, h`; a brush stroke is a batch of small rects, ≤ 500 commands per batch), `reveler_piece` / `masquer_piece` (flood fill from a cell, stopped by a wall segment or a door — a door stays a limit, as in B-101 —, a room open to the outside fills the map by design, the GM masks again), `partager_vue` (a rectangle, or null), `regler_calque_joueurs` (`calque`, `montre`), `reinitialiser`. `reinitialiser` empties tokens, fog, view and hidden layers and deletes the owners in the same transaction. `proprietaire` is not a core command: setting or clearing a token's owner is `PUT …/table/pions/:pid/proprietaire` (`{compte_id}` a member of the universe, or null), service-side, in the same transaction as the version bump. A player's command is accepted only for a token of hers: `verifier_lot_joueur` refuses the rest whole (AD-battlemap-distance-1 to 5).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
