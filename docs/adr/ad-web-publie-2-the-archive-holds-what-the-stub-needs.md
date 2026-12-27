# AD-web-publie-2 — The archive holds what the stub needs, built

## Status

In force.

## Context

The consumer has Node and no Rust.

## Decision

At its root, with no wrapping directory: `dist/` as the image's runtime stage copies it (compiled server, `dist/public`, `dist/wasm`, `dist/db/migrations`, the stub's demo data), `package.json` and `package-lock.json` (so the production dependencies install reproducibly), `scripts/faux-setup-token.mjs`, `VERSION` (one line) and `lancer-bouchon.mjs` (AD-web-publie-3). `node_modules/` is not in it: `better-sqlite3` is native and the archive must run on the consumer's architecture. No Rust and no source either.

## Rejected options

Shipping `node_modules` (one archive per platform); bundling the server into a single file (`better-sqlite3` stays native and the application's build would change).

## Consequences

The archive is architecture-free.
