# AD-battlemap-distance-4 — Writing a move from the player's device

## Status

In force.

## Context

Decision of the battlemap tool about remote play: a player moves her own tokens. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

The drop sends `POST …/table/commandes` `{version, commandes:[deplacer_pion]}` with the version read; the token stays on its drop cell meanwhile (no optimistic move of anyone else's view). `conflit` / `version`: the client refetches and sends the same absolute move once more (as the GM's, AD-159); a second `conflit` refetches and stops, **silently** (the token takes the position of the fresh state). `pion_non_proprietaire`: the token returns to its cell and an `Alerte` « Ce pion n’est pas à vous. » shows for 4 s. `jeu_a_distance_coupe`: the token returns, the state is refetched, no message (the drag has just disappeared). Any other failure: « L'action n'a pas abouti. » as for the GM. Stream and reconnection are those of AD-battlemap-table-6, unchanged.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
