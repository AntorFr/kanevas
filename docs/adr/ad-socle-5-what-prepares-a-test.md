# AD-socle-5 — What prepares a test

## Status

In force.

## Context

The harness and data of a test, and the tooling around it, are part of what it proves.

## Decision

The harness and data of a test are its reach (imports, fixtures read by literal path, SQL migrations read from `src/db/migrations/`). A touched `package-lock.json`, `tsconfig*.json`, a `package.json` change outside the keys `packageSans` lists (AD-ecrans-ui-2), a `.nvmrc` or `.node-version`, or a path no rule places and AD-socle-6 does not exclude, puts every test file in the socle (« when in doubt, we play », the rule of AD-niveau-3 for unknown paths, extended to the off-screen tests). `.sdlc.yaml` and `.env.example` are placed by that same rule: they put in the socle the tests that read them and those whose reads are in doubt, nothing else; deleted, they follow AD-socle-6. `rust/` follows AD-touches-5: a file of `rust/modules/<m>/` reaches the tests whose reach holds `wasm:<m>`; `Cargo.toml`, `Cargo.lock` and `rust-toolchain.toml` those holding any `wasm:` node; a Rust file no test reaches reaches none.

## Consequences

A dependency change plays the whole suite.
