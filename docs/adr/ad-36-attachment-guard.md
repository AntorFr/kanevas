# AD-36 — Attachment guard

## Status

In force.

## Context

An attachment is shown in a section, but its bytes are read through their own route: both must apply the same rule.

## Decision

A file is readable when the reader passes `fichierLisible` (`services/fichiers.ts`): a GM outside player mode reads every file; anyone else reads a file whose visibility is `joueurs`, or one they added themselves. The container guard (section read, outside a GM block for a non-GM) applies on top, in the sheet.

## Consequences

The bytes route, the list, the panel, « Utilisé dans », the sheet and the illustration all call that one function; a second hand-written `WHERE` is a defect.
