# AD-espace-systeme-1 — The sidebar knows two spaces

## Status

In force.

## Context

A system page was a row of tabs; the system must be walked like a universe.

## Decision

`Barre.tsx` has a **system branch** beside the universe's (address `/systemes/:sid…`), fed by `ITEMS_SYSTEME` (same `Item` shape; `role` means GM of the system, GM of an attached universe, member of an attached universe, admin) and the activated types as the Lore is. No second sidebar component.

## Rejected options

Keeping the tabs and adding links (two navigations for one page); a sidebar per screen (screens never carry the shell, `registre.ts`).

## Consequences

See `docs/systemes/systemes-jeu/espace-systeme.md`.
