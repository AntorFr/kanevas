# AD-157 — Batch generation is a sequential server job

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/generation.md`; this record keeps the detail and the options that were rejected.

## Decision

`bm_lots` / `bm_lots_lignes`; one line = one `generer()` call (AD-88, one image, 150 s, `verrou.ts` one engine at a time, so a batch also waits for the assistant's `generer_image`). The prompt = a fixed template + art direction text + the line (name, category, footprint, hint, remark) + top-down / background instructions of AD-158. The runner is started by the route; at startup the lines `en_cours` and `attente` of a running batch become `interrompu` and wait for the GM's « Reprendre » (one button for the batch, never resumed silently); « Arrêter le lot » discards every line not yet accepted (the running one ends first), so the batch is `termine`; a failed line can also be discarded alone; the assistant's `bm_lancer_lot` builds a `prepare` batch, only the GM's « Lancer » starts it. Visibility is deduced from where a file is added (AD-117, never sent by the client): the battlemap origins « direction artistique » and « brouillon » give `mj` (a library file chosen as a reference image is set `mj` by the art-direction service through the same visibility function), « bibliothèque » gives `joueurs`; accepting a draft moves its file to the library's through `services/fichiers.ts` (a visibility change owned by that service; the function belongs to `services/fichiers.ts` and the generation tool only calls it). A result must pass `typeParSignature`; failures store a fixed `code_echec`, never engine text (AD-90). ≤ 20 lines per batch, one running batch per universe: the spending bound (the engine uses the owner's Codex plan; no money is engaged by the product). Drafts are assets in state `brouillon` until accepted.

## Rejected options

parallel generation (the engine is single); automatic acceptance (the GM judges the style).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
