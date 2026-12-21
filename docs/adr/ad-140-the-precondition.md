# AD-140 — The precondition

Status: in force.

## Context

A script must not overwrite what changed between its read and its write.

## Decision

- Header `If-Match: "<fingerprint>"` carries the fingerprint of the object written: a section, a relation, a map or a file: its own; a `PATCH` of a sheet header: the **header fingerprint**, so a moved section does not block it; a full `PUT` of a sheet: the sheet's.
- Adding a relation takes none: it is idempotent (an identical relation is `inchangee`).
- A fingerprint no longer current is a **412** `empreinte_perimee`: nothing is written, the batch counts a refusal with the key and « modifiée depuis la lecture ». `If-None-Match: *` creates only, and is a 412 when the key (or a former key) exists.
- The check runs inside the write's transaction, after the rights are checked: a precondition is not an authorisation.
- Every write answers with the new fingerprints of what it wrote (the object's, the header's when touched, the sheet's), so a script chains its writes without rereading. Without the header the write applies.

## Rejected options

- 409: it belongs to `section_modifiee`, meant for people.
- A field in the body: a `DELETE` has none.

## Consequences

See `docs/systemes/api/synchro.md`.
