# AD-141 — Targeted import writes

Status: in force.

## Context

Resending a whole sheet to change one field risks breaking what changed elsewhere in it.

## Decision

- `PATCH /fiches/:cle` writes the header fields sent, alone (the `charge` fields of the type included).
- `PUT` and `DELETE /fiches/:cle/sections/:scle` create, rewrite or delete one section; `POST /fiches/:cle/relations` adds relations; `PATCH` and `DELETE /relations/:rid` change (nature, qualifier) or remove one relation, named by the id the read gave.
- Each is one call, one transaction, through the existing services (AD-2).
- A `parent` that is unknown or would make a cycle is a counted 400 `invalide`, `champ: parent`, nothing written; on a full `PUT` the parent is left as it is, with a warning.
- Every section has a key, so any section is addressable; a section managed by a tool is refused (`section_geree`).

## Rejected options

- JSON Patch over the whole sheet: a second write contract for the sheet.
- Addressing a section by id: its key does it, readable and stable.

## Consequences

See `docs/systemes/api/synchro.md`.
