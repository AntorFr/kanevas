# AD-agentique-2 — Delivered elements are code, not rows

## Status

In force.

## Context

A delivered element must not be modifiable by a route, and a migration must not drift from the release.

## Decision

`elements-livres/` exports a fixed list `{cle, sorte, nom, description, contenu, outils?, portee}` with `portee` = `'globale'` or `{outil: <module key>}`; a module declares the ones it brings in `DeclarationModule.elementsAgentiques`, without the registry naming any (AD-136). The text of the system instruction is the delivered global instruction `base`, byte for byte, and stays the first block of the prompt. A delivered element has no row and no `version`: every write route answers `refuse` / `element_livre` for an id `livre:<cle>`.

## Rejected options

Delivered rows seeded by migration (a release could not change them); Markdown files read at runtime from a volume (editable by hand, no test on content).
