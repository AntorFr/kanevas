# AD-ecrans-ui-3 — A barrel is read by its export statements

## Status

In force.

## Context

Adding a re-export to `frontend/src/ui/index.ts` concerns the names of the added module only.

## Decision

For a touched barrel the two versions are analysed (`analyser`). When the only difference is `export * from` or `export { … } from` statements added, removed or re-targeted, the touched names are the names those modules export (at `HEAD` for an addition, at the base for a removal, read from the module's own declarations; a module that cannot be enumerated touches every name). A screen is touched when its demand on the barrel is `true` (namespace, default, side effect: it takes everything) or contains a touched name or a name no module of the chain declares. Any other difference (a side-effect import such as `import './ui.css'` added, removed or reordered, a declaration, an `export =`) touches every screen reaching the file.

## Consequences

A re-export of a module no page uses selects no screen.
