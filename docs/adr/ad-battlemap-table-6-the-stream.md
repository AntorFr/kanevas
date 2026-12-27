# AD-battlemap-table-6 — The stream

## Status

In force.

## Context

Decision of the battlemap tool about play at the table: the table state, the fog, the live stream and the display. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

`GET …/flux` answers `text/event-stream` with `Cache-Control: no-cache, no-transform` and `X-Accel-Buffering: no`, a named event `event: battement` / `data: {}` every 20 s (below any proxy idle timeout; an event, not a `:` comment, because a browser `EventSource` never surfaces comments), and an initial `maj` on opening, and `id: <version>` / `event: maj` / `data: {"carte":N,"table":M}` for each accepted write to `bm_tables` **or** to `bm_cartes` (the document and the table have their own versions: the event carries both); a visibility switch or a deletion also pushes `maj` (the refetch then answers `introuvable`). The frame holds only versions, so the stream cannot leak what the fog hides; the client refetches the filtered state. `event: presence` `{affichages: N}` goes to the GM's streams only (the server decides by the role read in `membres`, never by the query parameter) each time a display opens or closes its stream. The client (`frontend/src/outils/battlemap/flux.ts`, shared by E-29 and E-30): `EventSource`; if it has not received the initial `maj` within **4 s** of opening, or nothing (event or `battement`) for **30 s** afterwards, it closes the stream and polls `GET /table` every 3 s (a healthy but quiet stream never falls back; mode kept for the session of the page); an error shows « Connexion perdue. » (E-29) or the discreet « Reconnexion… » (E-30), the browser's reconnection sends `Last-Event-ID`, and on every (re)connection the client refetches. The GM's writes are absolute (set a position, reveal a rect), so on `conflit` the client refetches and sends the batch once more; a second `conflit` is shown as « Cette table a changé » with « Recharger ».

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
