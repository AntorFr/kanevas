# AD-rust-8 — The example module has no product function

## Status

In force.

## Context

The path from Rust to both sides needs a proof that depends on no tool.

## Decision

`rust/modules/exemple` exports `fnv1a(text: &str) -> u32` (32-bit FNV-1a over the UTF-8 bytes: a string in, a number out) and `version() -> String` (the crate version: a string out). The pinned vector is `fnv1a("kanevas")`, computed by the Rust test and written as a literal in the three layers. No tool deletes it; later modules are added beside it and the documentation names it as the template to copy.

## Consequences

The example is the living template of `socle/rust.md`.
