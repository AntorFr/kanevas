# AD-battlemap-distance-1 — A player's move (rule of the core, `table` module)

## Status

In force.

## Context

Decision of the battlemap tool about remote play: a player moves her own tokens. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

The core's `appliquer(etat, commandes, contexte)` learns the caller's role: for a player the batch is accepted only if it holds 1 to 10 `deplacer_pion` and nothing else, every token being **owned by the caller** (the `proprietaires` the service passes in the context, read from `bm_pions_proprietaires`) and the destination keeping the footprint inside the map (AD-163). Any other command, and any token the caller does not own **or cannot see** (hidden, under the fog, unknown id), is the same refusal `pion_non_proprietaire` (403 `refuse`, `code` in the body, one message for the three cases: no hint that a hidden token exists). The fog does not limit the destination (AD-159: movement is free, the table judges); a token dropped under the fog leaves the player's view and stays visible to the GM.

## Rejected options

a second command for the player (`deplacer_mon_pion`): one move command, one validator.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
