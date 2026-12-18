# AD-battlemap-assistant-1 — Where the tools live

## Status

In force.

## Context

Decision of the battlemap tool about the assistant tools and skills of the battle map. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

Each tool of the module carries the `outilsAssistant` of its own domain (AD-136, `catalogueDe` appends them without naming any): `assets` → `bm_lister_assets` (GM and player), `bm_lire_direction`, `bm_ecrire_direction`, `bm_competence` (GM); `generation` → `bm_lancer_lot` (GM); `cartes` → `bm_creer_carte`, `bm_appliquer_commandes`, `bm_lire_carte` (GM). `outilsAssistant({db, compteId, universId, role})` returns `[]` for a role that has no use of the tool, so a player's catalogue is `bm_lister_assets` alone. The tools of `generation` and `cartes` also need `assets` accessible to the caller (composing and briefing pick from the library, and `bm_competence`, which serves the three skills, lives there): a tool disabled or hidden from the role removes its own tools, and disabling `assets` removes every tool of the module. A disabled generation tool (or no image engine, AD-88) removes `bm_lancer_lot`: E-27 would not exist to show the batch. Nothing here is a parameter of account, universe or role (AD-27, AD-74).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
