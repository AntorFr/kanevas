# AD-battlemap-table-5 — Routes

## Status

In force.

## Context

Decision of the battlemap tool about play at the table: the table state, the fog, the live stream and the display. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

(guarded scope, C-5, `/api/univers/:id/outils/battlemap/cartes/:cid`): `GET /table` (the state filtered for the caller, `version`, `commencee`, for a GM the owners and `peutEcrire`), `POST /table` (idempotent creation, GM only: « first opening of Jouer »), `POST /table/commandes` (`{version, commandes[]}` → `{version}`; stale → 409 `conflit` / `version`; `table_pleine` 409; `limite_depassee` 422 for a token or reveal outside the map), `PUT /table/pions/:pid/proprietaire`, `GET /flux`. A map the caller cannot read, a hidden map for a player and an unknown id answer `introuvable`; the table route of a GM in Player mode is the player's read. For a player with no table row the answer is `{commencee: false}` with no state (not a 404: the map exists and is readable). The display (E-30) calls the same `GET /table` and `GET /flux?role=affichage`; the route forces the player view whatever the session (AD-160).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
