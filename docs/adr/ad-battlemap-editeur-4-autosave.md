# AD-battlemap-editeur-4 — Autosave

## Status

In force.

## Context

Decision of the battlemap tool about the composed-map editor and the Rust core `battlemap-core`. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

The browser applies each command locally with the same Wasm (instant drawing), queues it and sends the queue ≈ 1 s after the last gesture or at once on close (`pagehide`); one request in flight; on failure it retries with a back-off and shows « Enregistrement impossible, nouvelle tentative… » keeping the queue; on `conflit` it stops and shows « Cette carte a changé » (the local queue is dropped on « Recharger »). The server's reply is the truth: a batch the server refuses (limit, foreign id) rolls the local document back to the last saved version and shows the matching message.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
