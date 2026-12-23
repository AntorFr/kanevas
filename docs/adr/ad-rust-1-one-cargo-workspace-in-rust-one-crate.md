# AD-rust-1 — One Cargo workspace in `rust/`, one crate per module

## Status

In force.

## Context

Several tools need compiled code, built in parallel by different tasks.

## Decision

One Cargo workspace in `rust/`, one crate per module in `rust/modules/<name>/`. A module is a `cdylib` + `rlib` crate (the `rlib` so `cargo test` links it natively), named after what it does, never after the tool that first uses it. Its public surface is `#[wasm_bindgen]` functions over plain values (numbers, strings, JSON text); no module reads the disk, the clock or the network, and none depends on another (shared code goes in a plain library crate in `rust/lib/`, added by the first module that needs it).

## Rejected options

One crate for all modules (every tool would rebuild and ship the others' code, and two tools in parallel would conflict in the same `lib.rs`); Rust beside each TypeScript service (no single `cargo test`, no single build); a separate repository (the artefact must be built into this image and tested by this suite).

## Consequences

Adding a module changes no script (see `socle/rust.md`).
