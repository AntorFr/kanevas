# AD-ecrans-ui-1 — The choice may read the base version of a touched file

## Status

In force.

## Context

A file of the design system that every page reaches touches every screen when only the file name is read, though a change in it concerns a few names, rules or keys.

## Decision

`ecransTouches(touches, fichiers, lire, lireBase)` takes `lireBase(path)`: `git show <base>:<path>` in the CLI (`null` when the file did not exist or cannot be read) and an in-memory reader in tests. A rule of AD-ecrans-ui-2 to 5 bounds a touched file only when both versions are readable and parse; a new, deleted or unparsable file takes the graph's answer, else every screen. `lireGraphe` also returns, per screen, what it demands of each file (`demandes`: a `Set` of names, or `true` for « all »). A `export * from` of the barrel hands a module only the names it exports.

## Consequences

The screens chosen by the graph itself do not change; the rules only narrow files that every page reaches.
