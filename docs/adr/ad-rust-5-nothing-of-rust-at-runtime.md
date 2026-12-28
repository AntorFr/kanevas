# AD-rust-5 — Nothing of Rust at runtime

## Status

In force.

## Context

The runtime image must stay small and carry no compiler.

## Decision

The Dockerfile has a stage `wasm` on a pinned `rust:<toolchain>-bookworm` image (`ARG RUST_VERSION`, equal to `rust-toolchain.toml`), which installs the `wasm32-unknown-unknown` target and `wasm-bindgen-cli` at `ARG WASM_BINDGEN_VERSION` (`cargo install --locked --version =…`), copies `rust/` and `scripts/rust-wasm.sh` and runs the script. The `build` stage copies `rust/pkg` from it before `npm run build`; the runtime stage copies only `dist/`, `dist/wasm/` included. The toolchain, `cargo`, `wasm-bindgen` and the sources of `rust/` are in no layer of the runtime image. The runtime stage ends with `RUN node dist/wasm/verifier.mjs` (built from `scripts/verifier-wasm.mjs`), which loads the example module from `dist/wasm/` and exits non-zero on a wrong value, so an image that cannot run its Wasm does not build. The stage is ordered so that a change to `src/` or `frontend/` does not rebuild it.

## Consequences

The image build, played by the tag workflow, proves the container wrapping; the suite plays the same script.
