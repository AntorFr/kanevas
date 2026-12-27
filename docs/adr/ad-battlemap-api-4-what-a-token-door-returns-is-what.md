# AD-battlemap-api-4 — What a token door returns is what the screen returns, filtered by the same code

## Status

In force.

## Context

Decision of the battlemap tool about the battle map by token: the same actions as the screens, reached by a script with an API token. The rule it sets is stated in `docs/systemes/battlemap/api.md`; this record keeps the detail and the options that were rejected.

## Decision

*Rule*: the services already decide by the account's role (`lireCarte` / `lireTable` / `lireLot` go through `filtrerPourJoueur`, the library through `fichierLisible`, AD-battlemap-editeur-5, AD-battlemap-table-5); the token door adds **no** filter and no shaping. A player's token therefore sees the visible assets, the visible maps without the GM-only layer, the table without the fog's hidden cells nor the pawns the player may not see, and moves only what a player moves on screen (AD-battlemap-distance-1). An art direction, a batch, a draft file and a GM-only map are the same 404 (`introuvable`) as on screen for a non-GM. A hidden map and an unknown id are the same answer, byte for byte. The proof is a test per answer shape (library, direction, batch, map, table) played with a GM token and a player token on the same data, comparing with the screen's route.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
