# AD-battlemap-assistant-9 — Tests

## Status

In force.

## Context

Decision of the battlemap tool about the assistant tools and skills of the battle map. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

Catalogue tests (`catalogue.test.ts` pattern): a GM has the eight tools, a player `bm_lister_assets` only, a role-less account none (`introuvable`); disabling `generation` removes `bm_lancer_lot`, `cartes` its three, `assets` all, hiding a tool from the player role removes it from the player's list; the schema of no tool contains a parameter named like an account, universe or role. Secrets: `bm_lister_assets` for a player never returns a GM-only or draft asset, and a GM-only layer of the map read by `bm_lire_carte`… is read as the GM would; the player has no map tool (the test reads the bytes of the player's catalogue). A refusal returns `{ok:false}` and no event; a source scan fails if a tool imports `better-sqlite3`/runs SQL.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
