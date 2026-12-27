# AD-battlemap-generation-2 — State machine

## Status

In force.

## Context

Decision of the battlemap tool about batch generation of assets with the image engine. The rule it sets is stated in `docs/systemes/battlemap/generation.md`; this record keeps the detail and the options that were rejected.

## Decision

A line: `attente` → `en_cours` → `brouillon` | `echec`; `brouillon` → `accepte` | `ecarte` | (« Régénérer ») `attente`; `echec` and `interrompu` → (« Réessayer » / « Reprendre ») `attente` | `ecarte`; `attente` / `en_cours` → `interrompu` at startup. « Régénérer » stores `remarque`, deletes the draft asset and its file (`asset_id` null) and puts the line back to `attente`; « Écarter » deletes the draft the same way. The batch: `prepare` → `en_cours` (« Lancer ») → `termine` the moment every line is `accepte` or `ecarte` (checked in the transaction of each line change); a line put back to `attente` keeps its batch `en_cours` (a draft or a failure already prevented the close; a `termine` batch is never reopened); « Arrêter le lot » marks every line not `accepte` as `ecarte` (deleting drafts), lets the running call finish first (its result is dropped and its file never stored) and closes the batch. A refused transition (the line is not in the needed state) is `conflit` with `detail: 'etat_ligne'`; a second open batch is `conflit` (`lot_en_cours`); more than 20 lines or an empty list is `invalide` (`champ` = `lignes`); a category outside the five, a footprint outside 1–20, a footprint on a `sol` / `mur`, a name over 80 or a hint over 200 characters are `invalide` with the line index in `champ`.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
