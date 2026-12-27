# AD-battlemap-assets-3 — Reads and counts

## Status

In force.

## Context

Decision of the battlemap tool about the asset library and the art direction. The rule it sets is stated in `docs/systemes/battlemap/assets.md`; this record keeps the detail and the options that were rejected.

## Decision

A player's list is filtered in the query (`valide` and file `joueurs`), counts per category included; the GM in player mode reads as a player (the actor rule of AD-9). « Utilisé sur N carte(s) » (singular up to 1: « 0 carte », « 3 cartes ») has N = `0` here: the function that counts reads the map documents through the core, and returns 0 while `bm_cartes` is absent from the schema; the editor wires it. `compter` / `effacer` of the module list assets, references and the direction text, in this order; the files stay.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
