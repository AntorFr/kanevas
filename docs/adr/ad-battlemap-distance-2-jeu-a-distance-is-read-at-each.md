# AD-battlemap-distance-2 — « Jeu à distance » is read at each write

## Status

In force.

## Context

Decision of the battlemap tool about remote play: a player moves her own tokens. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

`battlemap-tables.ts` reads `resoudreOutil(db, universId, 'battlemap/cartes').reglages.jeu_a_distance.valeur` (AD-125) in the request of every player command; off → `jeu_a_distance_coupe` (403 `refuse`), nothing is written. The setting is a boolean declared in `DeclarationModule` for `battlemap/cartes` (default `true`), so E-20 draws its switch from the registry — no screen of its own. The GM's commands ignore it. A GM in Player mode is a reader only: a command he sends is `refuse` / `mode_joueur`, as everywhere (`cartes.ts` rule); his drag is not offered.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
