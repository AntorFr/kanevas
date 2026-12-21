# AD-rust-2 — `wasm-bindgen --target web`, one artefact shared by both sides

## Status

In force.

## Context

The browser and the Node server run the same computation.

## Decision

One `.wasm` and one JS glue per module, built with `wasm-bindgen --target web`. The glue exposes `init` / `initSync` and the typed functions and needs no bundler plugin. Browser: Vite bundles the glue; its own `new URL('<module>_bg.wasm', import.meta.url)` makes Vite emit the `.wasm` as a hashed asset under `/assets/`, served by `@fastify/static` behind the session guard. Node: the loader reads the `.wasm` bytes and calls `initSync({ module })`. The same bytes run on both sides.

## Rejected options

`wasm-pack` (a tool that wraps the two already needed and pins its own wasm-bindgen); hand-written `extern "C"` exports (no strings or structures without rewriting the glue); `--target nodejs` for the server plus `web` for the browser (two artefacts, the thing to avoid).

## Consequences

There is no second build and no per-environment variant.
