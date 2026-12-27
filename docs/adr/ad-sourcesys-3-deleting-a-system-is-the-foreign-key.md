# AD-sourcesys-3 — Deleting a system is the foreign key's

## Status

In force.

## Context

Imports that target a deleted system must go with it without any service learning about the library.

## Decision

`elements_agentiques_imports.systeme_id` is `ON DELETE CASCADE`, so a system's removal removes its imports; the element and every other import stay and no sheet changes. The same holds for a universe (`univers_id`) and an element (`element_id`).
