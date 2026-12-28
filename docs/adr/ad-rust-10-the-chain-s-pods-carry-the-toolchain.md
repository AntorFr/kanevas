# AD-rust-10 — The chain's pods carry the toolchain, not this repository

## Status

In force.

## Context

Compiling Rust needs `cargo`, `rustc`, the wasm target and `wasm-bindgen`.

## Decision

`cargo`, `rustc`, the `wasm32-unknown-unknown` target and `wasm-bindgen` at the pinned version are in the chain's pod image. The repository declares what it needs (`rust-toolchain.toml`, the `wasm-bindgen` version of `Cargo.lock`) and `build:wasm` fails with the missing tool's name; it installs nothing itself.

## Consequences

A pod without the toolchain fails `build:wasm` loudly instead of skipping Rust.
