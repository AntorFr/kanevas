# AD-rust-3 — `npm run build:wasm` is the only way Rust gets compiled

## Status

In force.

## Context

The build of Rust must be reproducible and independent of the modules present.

## Decision

`npm run build:wasm` (`scripts/rust-wasm.sh`) runs `cargo build --release --target wasm32-unknown-unknown --workspace --locked`, then `wasm-bindgen --target web --out-dir rust/pkg/<module>` for each crate found in `rust/modules/`. It refuses to run when `wasm-bindgen --version` differs from the `wasm-bindgen` entry of `rust/Cargo.lock` (or of the file named by `CARGO_LOCK`, which is how a test forces a mismatch) and says which to install. `npm run build` does not compile Rust: it assumes `rust/pkg/` exists and copies it to `dist/wasm/`. `npm run tests:attestes` runs `build:wasm` first, before `typecheck`, which reads the generated `.d.ts`. A missing `rust/pkg/` is an error naming the command, never a skipped test.

## Consequences

The Node stage of the image needs no Rust; a module is added without touching `package.json`, the Dockerfile or any script.
