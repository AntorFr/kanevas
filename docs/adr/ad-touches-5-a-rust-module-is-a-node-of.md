# AD-touches-5 — A Rust module is a node of the graph, reached by the page that loads it

## Status

In force.

## Context

A change in `rust/` must select the screens that load the module, not every screen.

## Decision

Files of `rust/modules/<m>/` are the node `wasm:<m>`. A file is linked to `wasm:<m>` when it imports `…/rust/pkg/<m>/…` (the generated glue, which is git-ignored and not a file of the list) or calls `chargerModule('<m>')` with a literal. `frontend/src/wasm/charger.ts`, which names every module in one table, links to none. A touched `rust/modules/<m>/**` touches the screens that reach `wasm:<m>`, none when no page loads it. `rust/Cargo.toml`, `Cargo.lock` and `rust-toolchain.toml` touch the screens that reach any `wasm:*`. `frontend/src/wasm/*` follows the ordinary graph (the proof page `essai/` is reached by no page and is off-screen). A `chargerModule(name)` with a non-literal name links to every `wasm:*`. Server code (`src/wasm/*`, `src/**`) stays off-screen (AD-niveau-3).

## Consequences

This rule decides before the `rust/` entry of `HORS_ECRAN`.
