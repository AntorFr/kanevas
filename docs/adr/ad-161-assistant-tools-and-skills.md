# AD-161 — Assistant tools and skills

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

`outilsAssistant` adds, for a GM: `bm_lister_assets`, `bm_lire_direction`, `bm_ecrire_direction`, `bm_lancer_lot` (builds the batch from a list, the GM starts it), `bm_creer_carte`, `bm_appliquer_commandes` (a batch of core commands on a map, validated whole), `bm_lire_carte` (compact description); for a player: `bm_lister_assets` only. The universe and role are closed over (as every tool). **Skills** are Markdown documents `src/outils/battlemap/competences/*.md` (direction artistique, lot d'assets, composition de carte — the cell conventions, the layer order, how to pick assets by footprint), returned by the tool `bm_competence(nom)` and listed in the tool descriptions; they ship with the image. Composition is **commands**, not free JSON: an invalid command is refused with a sentence the assistant can act on.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
