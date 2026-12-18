# AD-galaxie-systemes-4 — Names collapse by priority in one pure function

## Status

In force.

## Context

Binds: AD-rendu-9, AD-carte-4.

## Decision

`nomsVisibles(candidats, vue)` (`carte-noms.ts`), pure: candidates are `{cle, x, y, texte, priorite}`, sorted by `priorite` (defined systems `0`, drawn stars `1`), then by `taille` descending, then by `cle`; each label is placed in that order and kept only if its box (a width of `0.6 × corps × caractères`, 12 px high, centred under the star) meets no box already kept; the result is the set of kept `cle`. A drawn star's label is « Étoile » followed by its coordinates (`Étoile 12, -4`, an ASCII hyphen; the panel of a drawn star says « Étoile de classe <label> » and does not repeat the coordinates), and has no zoom threshold: it gives way to a defined system's name by collision only (`carte-noms.ts`).

## Rejected options

hiding every name below a threshold (a defined system must keep its name while a drawn one yields).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
