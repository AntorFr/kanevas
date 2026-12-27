# AD-battlemap-table-9 — Tests (AD-165)

## Status

In force.

## Context

Decision of the battlemap tool about play at the table: the table state, the fog, the live stream and the display. The rule it sets is stated in `docs/systemes/battlemap/jeu.md`; this record keeps the detail and the options that were rejected.

## Decision

`battlemap-core/tests/fixtures/table/*.json`: a document, a state, a command batch, the expected result and the expected player view, played by `cargo test` and by a Node test on the Wasm. A fixture carries a secret string in each hidden thing (a GM-only layer's element name, a hidden token, a token under the fog, a masked layer, an unreadable sheet title, a GM-only asset); the secrets test reads the **bytes** of the player's `GET /table`, of the map read, and of everything a stream carries, and fails if any appears. A live test opens two clients on a test server (a GM write seen by the second client within 2 s on SSE, within 4 s on the poll). The source-scan test of AD-battlemap-editeur-9 also covers the fog and the table limits.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
