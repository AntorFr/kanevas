# AD-battlemap-table-1 — Layout

## Status

In force.

## Context

Decision of the battlemap tool about play at the table: the table state, the fog, the live stream and the display. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

`battlemap-core` has a `table` module (same crate, same Wasm, same loaders as AD-battlemap-editeur-1): the state type, its closed list of commands, `vue_joueur`, `redimensionner_etat` and the fog rules. `src/services/battlemap-tables.ts` is the only reader/writer of `bm_tables` and `bm_pions_proprietaires` (AD-2); the migration (next number at merge, AD-51) creates both. `src/services/battlemap-flux.ts` is the in-memory fan-out of AD-159 (a map of `carte_id` → open streams, with their role `jeu` / `affichage`); it holds no data, only versions and counts. The tool's `donnees` (`compter` / `effacer`) learns `bm_tables`: `effacer` deletes the owners and the tables **before** `bm_cartes` (same ordering rule as AD-150).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
