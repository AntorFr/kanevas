# AD-battlemap-table-4 — Fog applies to content

## Status

In force.

## Context

Decision of the battlemap tool about play at the table: the table state, the fog, the live stream and the display. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

`vue_joueur(document, etat, contexte)` runs after the document filter of AD-156: a floor cell is shown when its cell is revealed; a wall or door segment when **either** cell it separates is revealed (the player sees the wall of the room he is in); an element when **any** cell of its footprint is revealed; a token when `visible` **and** any cell of its footprint is revealed. Layers in `calques_masques` and GM-only layers are removed whole. A token whose asset is GM-only appears as a plain disc with its name (donnees rule 4); its `fiche_id` is dropped unless the sheet is readable (AD-64). The fog bitmap itself is sent to the player (the only shape) so the client draws the black ground; nothing else of what lies under it. No count is sent. A GM outside Player mode gets everything plus the bitmap (he draws the amber veil from it).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
