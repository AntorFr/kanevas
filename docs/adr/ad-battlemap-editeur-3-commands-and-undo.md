# AD-battlemap-editeur-3 — Commands and undo

## Status

In force.

## Context

Decision of the battlemap tool about the composed-map editor and the Rust core `battlemap-core`. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

A command is a tagged JSON object (`peindre_sol`, `tracer_mur`, `poser_porte`, `poser_element`, `deplacer_element`, `pivoter_element`, `supprimer_element`, `gommer`, `lier_fiche`, `creer_calque`, `renommer_calque`, `regler_calque`, `ordonner_calque`, `supprimer_calque`, `redimensionner`, `retourner_element` (mirror), `mettre_a_echelle` (scale 0.25 to 4), `dupliquer_elements` (also used by paste) — the list is closed, nothing else); the core applies it and returns its **inverse**. A new map is created by the core (`carte_vide`) with the three layers « Sol », « Murs », « Objets », in that order, none « MJ seul », and no content. The undo stack lives in the browser, in memory, for the open editor only: « Annuler » sends the inverses of the last gesture (one gesture = one batch) as a new batch with the current `version`, so undo and redo are ordinary writes; the stack is cleared on « Recharger ». A gesture that was a drag is one command at release, not one per pointer move. Deleting a layer returns an inverse that restores its content. The « 5 000 elements » of AD-163 counts `elements[]` only (floor cells, wall segments and doors are bounded by the 200 × 200 grid and by the 2 MB ceiling); one counter, in the core.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
