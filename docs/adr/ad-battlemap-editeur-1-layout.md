# AD-battlemap-editeur-1 — Layout

## Status

In force.

## Context

Decision of the battlemap tool about the composed-map editor and the Rust core `battlemap-core`. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

The crate `battlemap-core` is a member of the socle's Cargo workspace; its Wasm build is loaded by the browser (served as a static asset of `dist/public`) and by the server (`src/outils/battlemap/coeur.ts`, the only loader: one instance, pure functions, no I/O). `src/outils/battlemap/` has the tool `cartes` (a `DeclarationCarte`: `cartes()` lists the composed maps of the universe for E-10, `creation` receives the title **and the size** — the contract extension of AD-155, optional `largeur` / `hauteur`, defaults from the registry setting — , `rendreVisible`, `donnees` with `compter` / `effacer` for `bm_cartes`, `utilisations`). `src/services/battlemap-cartes.ts` is the only reader/writer of `bm_cartes` (no SQL in routes or tools, AD-2). The migration takes the next number at merge (AD-51) and creates `bm_cartes` only; `bm_tables` and `bm_pions_proprietaires` belong to the table.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
