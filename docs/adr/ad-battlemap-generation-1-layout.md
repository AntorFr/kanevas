# AD-battlemap-generation-1 — Layout

## Status

In force.

## Context

Decision of the battlemap tool about batch generation of assets with the image engine. The rule it sets is stated in `docs/systemes/battlemap/generation.md`; this record keeps the detail and the options that were rejected.

## Decision

The tool `generation` joins `src/outils/battlemap/index.ts` (type *generateur*, `depends on assets`; it is absent from the registry's accessible tools when `choisirAdaptateur()` says `aucun`, AD-88, decided at each read, never stored). `src/services/battlemap-lots.ts` is the only reader/writer of `bm_lots` / `bm_lots_lignes` (no SQL in routes or tools, AD-2); `src/services/battlemap-generation.ts` is the runner and owns the prompt (`construirePrompt`, pure). Routes (guarded scope, C-5, under `/api/univers/:id/outils/battlemap/lots`): `GET /` (`{lot, moteurOccupe, directionArtistique}`: `lot` is the batch not `termine`, else `null`, a closed batch is not shown again; `moteurOccupe` a boolean; `directionArtistique` the art direction text cut at 140 characters, `null` when empty), `PUT /` (replace the lines of a `prepare` batch, or create it; 1–20 lines), `POST /lancer`, `POST /reprendre`, `POST /arreter`, `POST /lignes/:lid/accepter`, `/regenerer` (`{remarque}`), `/ecarter`, `/reessayer`; no route serves a draft's picture: a draft is an asset whose GM-only file is served by the library's file route. A non-GM is `introuvable`; a GM in Player mode gets `refuse` on a write and `introuvable` on a read (the roles table of E-27); an absent engine makes every route of the tool a `callNotFound` like an unregistered path. The migration (next number at merge, AD-51) creates `bm_lots` and `bm_lots_lignes` only; `bm_lots_lignes.asset_id` is `ON DELETE SET NULL`, `lot_id` `ON DELETE CASCADE`, and `compter` / `effacer` of the module list lots then lines, **before** assets (module order: generation's rows first, then assets', so `supprimerUnivers` never meets a foreign key).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
