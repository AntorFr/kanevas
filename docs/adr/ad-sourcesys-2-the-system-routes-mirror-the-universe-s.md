# AD-sourcesys-2 — The system routes mirror the universe's

## Status

In force.

## Context

A system import is the same gesture as a universe import.

## Decision

`PUT /api/instance/agentique/elements/:id/imports/systemes/:sid` with `{visibilite}` and its `DELETE` call `importerElement` / `retirerImport` with the target `{systeme: sid}`; codes are those of AD-ajout-4 (201 created, 200 changed or unchanged, `element_livre` first, `element_global`, `introuvable` for an unknown element, system or import, 400 `visibilite_invalide`). The system's existence is read by an id lookup in `systemes_jeu`. A second import of the same element on the same system is an upsert; the same element imported in a system and in one of its universes holds two rows, never merged.
