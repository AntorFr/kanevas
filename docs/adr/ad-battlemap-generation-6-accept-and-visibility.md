# AD-battlemap-generation-6 — Accept and visibility

## Status

In force.

## Context

Decision of the battlemap tool about batch generation of assets with the image engine. The rule it sets is stated in `docs/systemes/battlemap/generation.md`; this record keeps the detail and the options that were rejected.

## Decision

« Accepter » turns the asset `valide`, sets the line `accepte` and moves the file to `joueurs` (the library's visibility, a constant, not a setting) through `modifierFichier` (owned by `services/fichiers.ts`; the tool only calls it), all in one transaction; it is refused with `bibliotheque_pleine` if the universe holds 5 000 `valide` assets. An accepted asset is an ordinary library asset: removing it from E-25 leaves the line `accepte` with a null `asset_id`. A draft is never served to a player (E-25's list filters `etat = 'valide'` and the file is `mj`). « Retirer… » on a draft card calls the same `ecarter`.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
