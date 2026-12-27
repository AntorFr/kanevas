# AD-export-1 — The shape of the export and its snapshot

Status: in force; detail of AD-148.

## Context

An export must not mix two instants, must not hold the application's only connection, and must not carry a line the token's account could not read one by one.

## Decision

- `GET /api/v1/univers/:u/export` answers `200 application/x-ndjson`, one JSON object per line, each with `type`: first `{type:"entete", univers, cle, genere_le, depuis, fiches, fichiers, cartes}` (`fiches` counts the set, filtered when `?depuis` is given; `fichiers` and `cartes` count all the account reads); then every `fiche` line (the read form of `GET /fiches/:cle`, fingerprints included), every `fichier` line and every `carte` line, each group by id; a last `{type:"fin", lignes}` line, `lignes` counting the lines written before it, header included, by which a script knows the stream was not cut.
- Every line is produced by the read services (rights, import form, fingerprints).
- **Snapshot**: the stream reads through a dedicated read connection on the same SQLite file (WAL), opened for the request, `BEGIN` before the first row, closed at the end or when the client leaves; the application's write connection is never held. An in-memory database (tests only) builds the export in one synchronous pass.
- Backpressure: the response waits for `drain`; no line is built ahead.
- `?depuis=<ISO date>` keeps the sheets whose `modifie_le` is at or after it (a false alarm is allowed, a miss is not); files and maps are always all listed. A bad date is 400 `invalide`, `champ: depuis`.
- `?empreintes=1` returns the fingerprint list alone: a `fiche` line is `{type, id, cle, empreinte, empreinte_entete, modifie_le}`; files and maps keep their line.
- A `lecture` token suffices; a universe the token does not reach is 404. A file's bytes are never in the stream: the script downloads `GET /fichiers/:cle/contenu` for the fingerprints that changed.

## Rejected options

- One JSON array: the whole universe in memory before the first byte.
- A long transaction on the write connection: it would block every write for the length of a slow download.
- A cursor over several calls: a copy assembled from several instants.
- A deleted-since list under `?depuis`: no tombstone exists; the script compares ids with the full fingerprint list.

## Consequences

See `docs/systemes/api/synchro.md`.
