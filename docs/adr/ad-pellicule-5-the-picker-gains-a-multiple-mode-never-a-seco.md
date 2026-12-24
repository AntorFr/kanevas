# AD-pellicule-5 — The picker gains a `multiple` mode, never a second picker

## Status

In force.

## Context

The author picks several images of the media library in the order he wants.

## Decision

`SelecteurFichier` (`ecrans/fiche/fichiers.tsx`) with `multiple` keeps an ordered list of ticked ids, renumbers on untick, hides the device tile, and hands the ordered `Fichier[]` to `onChoisirPlusieurs`, which reads each again (`…/detail`, as `choisir` does for one) before inserting; the gone ones are reported, not inserted. The text written is built by one pure function of `ui/editeur-logique.ts` (`blocPellicule(fichiers)`: fences and lines, using `referenceFichier` for each line) and the caret test by another (`dansPellicule(texte, position)`: inside a `+++pellicule` block, read as the engine does — fence lines, not a pattern over the whole text); the newline rules around the insertion are those of `insererTexte`/`referenceFichier`, not copied.

## Consequences

No data, migration or route.
