# AD-battlemap-distance-3 — What the player's read says about her

## Status

In force.

## Context

Decision of the battlemap tool about remote play: a player moves her own tokens. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

`GET …/table` for a player (and for a GM in Player mode) adds `mesPions` (the ids of the tokens she owns **and sees**, for the ring) and `deplacement` (`true` when remote play is on, the table has started, the reader is a real player and owns at least one token she sees: a player with none, or the table account, stays read-only, as E-29 says) and `jeuADistance` (the setting itself, so that a reader who owns no token still gets the line « Seul le MJ déplace les pions. » when it is off); never the owners of other tokens (those stay in the GM's read, AD-battlemap-table-5). The client offers the drag on every visible token when `deplacement` is true and draws the ring on those of `mesPions`; it holds no rule of its own (a token that is not hers is refused by the server, which is what P-29 shows) (the server decides, the core refuses). The flag is refetched on each `maj`, on each reconnection and after a `jeu_a_distance_coupe` refusal; a change of the setting itself pushes no event (the next refetch or refusal tells it).

## Rejected options

pushing `maj` from the registry write (a hook in `kanevas-outils-cadre` for a one-line message).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
