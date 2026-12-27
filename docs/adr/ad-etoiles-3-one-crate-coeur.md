# AD-etoiles-3 — One crate, `coeur`; modules inside it; the default density lives there

## Status

In force.

## Context

Binds: AD-139, AD-147, the Rust workspace of `kanevas-socle-rust`.

## Decision

the socle builds every crate of `rust/modules/*` into `rust/pkg/<module>/`; this epic's unique binary is the crate `rust/modules/coeur` (the epic's documents write `core/` for it; a crate cannot be named `core`), with the Rust module `generation` (this slice; `rendu` comes with `-carte`, not built). The slice created the crate (`Cargo.toml` with `wasm-bindgen`, `serde`, `serde_json`, the `cdylib` type, as the socle's example crate), and `npm run build:wasm`, which compiles every crate of `rust/modules/*`, picks it up without any change to the socle; `npm run build` copies it to `dist/wasm/coeur/`; the server loads it with `chargerModule('coeur')` (`src/wasm/charger.ts`), the browser with the loader of `frontend/src/wasm/`. The `.wasm` exports flat functions with `wasm-bindgen` (numbers, `Float64Array`, `Uint8Array`, and a JSON `String` for structured results, built with `serde_json`); a result computed by the two bindings is the same bytes of JSON. `DENSITE_DEFAUT` is a constant of the core (0.68: Éneria's `defaut` density, 0.6757, rounded; AD-147 « defaults live only in the core »), read through an exported function by the service that creates a galaxy. The output types of an interior (`Etoile`, `Planete`, `Lune`, `Ceinture`, `Comete`, `Nebuleuse`, `Compagne`, serialisable, no draw yet) are declared in `generation` so that `-systeme` adds the draw without changing the contract (the plan's note); they are tested only by a serialisation round-trip. If a crate (`serde`, `serde_json`) or the target is missing from the pod, the task stops naming it — it installs nothing, as the socle's tasks.

## Rejected options

one crate per module — two binaries, AD-139; a hand-written JSON encoder — more code than the crate.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
