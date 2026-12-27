# AD-3 — Everything in TypeScript on Node

## Status

In force.

## Context

The product is one small application run by one person.

## Decision

Backend and frontend are TypeScript; the server runs on Node 20 (`better-sqlite3`, Fastify, React). The only other language is the Rust compiled to WebAssembly (AD-rust-1).

## Consequences

One toolchain for typecheck and tests (`npm run typecheck`, `npm test`); no second runtime in the image.
