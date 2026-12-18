# AD-ecrans-ui-2 — `package.json` touches no screen when only keys that build nothing changed

## Status

In force.

## Context

A change of the name or of a test script does not change what the screens run on.

## Decision

Both versions are parsed as JSON and the changed top-level keys and `scripts` entries are listed. Keys that touch no screen: `name`, `description`, `keywords`, `license`, `author`, `repository`, `homepage`, `bugs`, `private`, and the `scripts` entries `test`, `typecheck`, `controle-langue`, `tests:*`, `import:*`. Everything else touches every screen: the dependency fields (`dependencies`, `devDependencies`, `peerDependencies`, `optionalDependencies`, `overrides`, `resolutions`, `workspaces`), `engines`, `type`, `exports`, the `scripts` entries `build*`, `start`, `dev*`, any key or entry not named, an unparsable file. The list is a whitelist: a new key is « all » until someone adds it. `package-lock.json` is not covered (a lock change is a dependency change).

## Rejected options

Treating `package.json` as « no screen » whatever changed (a `build` script or an `engines` change changes what the screens run on).

## Consequences

The same whitelist (`packageSans`) serves the socle (AD-socle-5).
