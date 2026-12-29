# AD-harnais-5 — `dist/` is rebuilt before the screen tests, not taken stale

## Status

In force.

## Context

A screen test run against a `dist/` older than the sources proves the old product.

## Decision

`ensureBuilt()` compares the newest mtime of `src/`, `frontend/src/`, `frontend/index.html` and the build configurations with `dist/server.js` and `dist/public/index.html`, and runs `npm run build` (its output kept in the failure message) when the sources are newer or `dist/` is missing. It lets one build at a time run per clone: the decision is taken under a SQLite lock (`node_modules/.kanevas-build.lock`), never before it, since `dist/` may look fresh during a build. The system releases the lock of a killed process.

## Consequences

Under `tests:attestes`, which builds first, nothing is rebuilt; the check costs one directory walk per test file.
