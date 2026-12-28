# AD-battlemap-editeur-2 — Routes

## Status

In force.

## Context

Decision of the battlemap tool about the composed-map editor and the Rust core `battlemap-core`. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

(guarded scope, C-5, under `/api/univers/:id/outils/battlemap/cartes`): `POST /` (title, optional size → `{id}`), `GET /:cid` (the document **filtered for the caller by the core**, `version`, the cell size, `peutEcrire`), `POST /:cid/commandes` (`{version, commandes[]}` → `{version, inverses[]}`; the batch is applied whole by the core or refused whole), `PATCH /:cid` (title, `visible`, size and cell size, the size through the core's resize command), `DELETE /:cid`. A write of a non-GM is `introuvable`, of a GM in Player mode `refuse`; a map hidden from players is `introuvable` for a player; the library panel reads `GET …/assets` (assets tool). `conflit` with `detail: 'version'` for a stale write, `carte_pleine` (conflit) when a limit of AD-163 stops a batch, `limite_depassee` (invalide, `champ` = `taille`) for a resize that leaves elements out, `asset_inconnu` and `fiche_inconnue` (invalide) for a foreign id.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
