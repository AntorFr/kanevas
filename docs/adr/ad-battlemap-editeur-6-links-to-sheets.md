# AD-battlemap-editeur-6 — Links to sheets

## Status

In force.

## Context

Decision of the battlemap tool about the composed-map editor and the Rust core `battlemap-core`. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

`lier_fiche` checks that the sheet is in the universe and readable by the caller (AD-64); « Ouvrir la fiche » navigates to the sheet with the usual guards (no preview of the title in the document: the document keeps the id only, the editor resolves the title by `lireFiche` at display). Deleting the sheet leaves the id; the editor shows « Fiche introuvable » on the element.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
