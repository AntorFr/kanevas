# AD-battlemap-generation-3 — The runner

## Status

In force.

## Context

Decision of the battlemap tool about batch generation of assets with the image engine. The rule it sets is stated in `docs/systemes/battlemap/generation.md`; this record keeps the detail and the options that were rejected.

## Decision

One in-process loop per server, started by `lancer` / `reprendre` / `regenerer` / `reessayer` (it processes every `attente` line of every `en_cours` batch, oldest batch then line rank, one `generer()` at a time through `verrou.ts`, so a batch also waits for the assistant's `generer_image` — the screen shows « Le moteur d'image est occupé, votre lot attend son tour. » while the line has been `en_cours` and the lock is held by someone else, derived from `verrou.ts` state, not stored). Per line: build the prompt, `generer(prompt, signal)` (150 s, AD-90), `typeParSignature` must say an inline image type and the type must be PNG for the alpha step (a non-PNG type is stored as is, opaque); then the transparency step (AD-battlemap-generation-4); then `ajouterFichier` with the origin `{ou:'brouillon'}` (a third origin beside AD-battlemap-assets-2, visibility `mj`, deduced, never sent) and a `bm_assets` row `etat: 'brouillon'` (name, category, footprint from the line; `vue_dessus` true except for `sol` / `mur`), in one transaction with the line's move to `brouillon`. Any failure stores `code_echec` among a closed list (`moteur`, `delai`, `image_invalide`, `bibliotheque_pleine`, `moteur_absent`) and the UI words of it are fixed (« Échec : le moteur d'image n'a pas répondu. », « …a dépassé le délai. », « …n'a pas rendu une image. », « Échec : la bibliothèque est pleine (5 000 assets). », « Échec : plus de moteur d'image. »); nothing the engine or the child wrote is read, logged or stored (AD-90). The loop stops when nothing is `attente`; a crash of one line never stops the others.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
