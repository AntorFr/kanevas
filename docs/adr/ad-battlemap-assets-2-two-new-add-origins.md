# AD-battlemap-assets-2 — Two new add origins

## Status

In force.

## Context

Decision of the battlemap tool about the asset library and the art direction. The rule it sets is stated in `docs/systemes/battlemap/assets.md`; this record keeps the detail and the options that were rejected.

## Decision

`CibleFichier` has `{ou:'bibliotheque'}` (visibility `joueurs`) and `{ou:'direction'}` (visibility `mj`), still deduced by `ajouterFichier` and never sent (AD-117); an asset added from the media library keeps its file's visibility; a reference chosen from the library is turned `mj` by `modifierFichier`. `effacerFichier` refuses a file backing an asset: it answers `conflit` with `detail: 'fichier_bibliotheque'` (« Ce fichier est utilisé par la bibliothèque d'assets. »), a file backing a reference is simply unlinked (`ON DELETE CASCADE`).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
