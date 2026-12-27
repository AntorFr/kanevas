# AD-battlemap-assistant-2 — Tools only compose services (AD-27)

## Status

In force.

## Context

Decision of the battlemap tool about the assistant tools and skills of the battle map. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

`bm_lister_assets({categorie?, recherche?})` calls the library list under the caller's rule (a player: only what the GM left visible) and returns at most 100 assets as `{id, nom, categorie, largeur, hauteur, vue_dessus, tags}`, the id being what the other tools take; `bm_lire_direction()` returns `{texte, version, references: [légende…]}` (captions, never the images; the GM-only direction is `introuvable` to a player, who has no such tool anyway); `bm_ecrire_direction({texte, version})` calls `ecrireDirection` (assets tool) with the version read, text ≤ 5 000 characters; `bm_lancer_lot({lignes})` saves the list as a `prepare` batch through the generation service (AD-battlemap-generation-8) and **never starts it** — the name is the epic's (AD-161), the description says « prépare, le MJ lance » ; `bm_creer_carte({titre, largeur, hauteur})` calls the editor's `creerCarte` and answers `{carte_id, calques: [{id, nom, type}]}` (the layer ids are what the commands need); `bm_appliquer_commandes({carte_id, version, commandes})` calls the editor's batch service, validated whole by the core (AD-153); `bm_lire_carte({carte_id})` returns a compact description (size, layers, then one line per element and per wall run with its asset **name**, version) built in the tool from the filtered read of `lireCarte` (the assistant has no player mode, so it reads as the GM). A refusal is `{ok:false, erreur}` with no event (AD-76); a write returns its `evenement`.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
