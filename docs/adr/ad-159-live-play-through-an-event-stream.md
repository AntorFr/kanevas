# AD-159 — Live play through an event stream

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

`GET /api/univers/:id/outils/battlemap/cartes/:cid/flux` (SSE, session guard): the server pushes `{version}` after each accepted write to `bm_tables` and the client refetches the filtered state (small state, no diff protocol); the GM's moves (and a player's own token moves, by AD-battlemap-distance-1) go through `POST …/table/commandes` (the core validates: bounds, token ownership from `bm_pions_proprietaires`, never walls or fog — movement is free, the table judges). In-memory fan-out in the single process (the deployment has one replica, SQLite); the client reconnects with `Last-Event-ID` and falls back to a 3 s poll when the stream is blocked. A write needs the current `version`. The stream URL takes `?role=affichage` for E-30; the process counts these open streams per map, which gives the GM's « Écran joueurs connecté » (in memory, no table).

## Rejected options

WebSocket (no need for client-to-server frames beyond POST); a broker (one process); the `kanevas-synchro` transport (it serves external agents, not browsers).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
