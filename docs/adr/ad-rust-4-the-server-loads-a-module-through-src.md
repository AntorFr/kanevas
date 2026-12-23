# AD-rust-4 — The server loads a module through `src/wasm/charger.ts`

## Status

In force.

## Context

A tool's route needs its module, and only its own.

## Decision

`chargerModule(name)` resolves the directory in this order: `WASM_DIR` (tests, alone when set), the loader's own directory, `dist/wasm/` next to the compiled server, `rust/pkg/` in the working tree. It reads `<name>_bg.wasm`, imports `<name>.js` and calls `initSync`; the instance is cached per module. A missing or unreadable artefact throws an error with a fixed message (no host path in it). The module is loaded at first use, never at startup. The frontend has the twin `frontend/src/wasm/charger.ts` (`await init()` once per module, cached); both are typed by the generated `.d.ts`.

## Consequences

The browser loader has a closed table of importers, unlike the server loader.
