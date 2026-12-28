# AD-155 — A composed map is a tool map

## Status

In force.

## Context

Decision of the battlemap tool (module `battlemap`, `src/outils/battlemap/`). The rule it sets is stated in `docs/systemes/battlemap/cadre.md`; this record keeps the detail and the options that were rejected.

## Decision

Listed in E-10 through `DeclarationCarte.cartes()`, created through `creation`, like the galaxy (`swn`); the creation dialog also asks the size, which the tool's `creation` receives beside the title (an optional size, defaults from the E-20 setting). The existing `cartes` / `elements_carte` and AD-68/AD-70 are untouched; a token's sheet link reuses `lireFiche` under the usual guards.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
