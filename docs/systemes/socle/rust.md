# Rust compiled to WebAssembly

Rust in Kanevas is compiled to WebAssembly (Wasm) and loaded by the browser and by the Node server from one artefact. The ground ships one example module with no product function; the tools built on it (the spatial map and the others) add their own modules, each in its own crate. Decisions: AD-rust-1 to AD-rust-10.

## Shape

```
rust/
  Cargo.toml            workspace: members = ["modules/*"], resolver = "2", shared [workspace.package] and release profile
  Cargo.lock            committed (reproducible build, and the source of the wasm-bindgen version)
  rust-toolchain.toml   channel pinned, target wasm32-unknown-unknown (no components: rustfmt and clippy are not guaranteed)
  modules/
    exemple/            the example module
  pkg/                  generated, git-ignored: pkg/<module>/<module>.js, <module>_bg.wasm, <module>.d.ts
scripts/rust-wasm.sh    the one build script: cargo build + wasm-bindgen, for every crate of rust/modules
src/wasm/               server side: charger.ts (loader) and the tests (cargo, exemple, scripts, verifier, image, built proof page)
scripts/copier-wasm.mjs, scripts/verifier-wasm.mjs   the `npm run build` copy to dist/wasm/, and the image's last check
frontend/vite.essai.config.ts   builds the proof page alone, for the test of AD-rust-9
frontend/src/wasm/      browser side: charger.ts (loader), the proof page (not routed, not built)
```

- **A crate per module** (AD-rust-1): a `cdylib` + `rlib` named after what it does; its surface is `#[wasm_bindgen]` functions over plain values (numbers, strings, JSON text); it reads no disk, clock or network and depends on no other module. Shared code goes in a plain library crate in `rust/lib/`, added by the first module that needs it.
- **One artefact for both sides** (AD-rust-2): `wasm-bindgen --target web`, one `.wasm` and one JS glue per module. In the browser Vite bundles the glue and emits the `.wasm` as a hashed asset under `/assets/`, served behind the session guard; on the server the loader reads the bytes and calls `initSync({ module })`.
- **One way to compile** (AD-rust-3): `npm run build:wasm` runs `cargo build --release --target wasm32-unknown-unknown --workspace --locked` and then `wasm-bindgen` for each crate found. It refuses to run when `wasm-bindgen --version` differs from the entry of `rust/Cargo.lock` and names the one to install. `npm run build` does not compile Rust: it copies `rust/pkg/` to `dist/wasm/`. `npm run tests:attestes` runs `build:wasm` first, before `typecheck`. A missing `rust/pkg/` is an error naming the command, never a skipped test.
- **The server loader** (AD-rust-4): `chargerModule(name)` in `src/wasm/charger.ts` looks in `WASM_DIR` (alone when set), the loader's own directory, `dist/wasm/`, then `rust/pkg/`; it caches the instance per module, loads at first use and never at startup, and throws a fixed-message error with no host path when the artefact is missing. The browser twin is `frontend/src/wasm/charger.ts`, with a closed table of importers.
- **Nothing at runtime** (AD-rust-5): the Dockerfile stage `wasm` (a pinned `rust:<toolchain>-bookworm`, `ARG RUST_VERSION` equal to `rust-toolchain.toml`, `ARG WASM_BINDGEN_VERSION`) builds `rust/pkg`; the `build` stage copies it; the runtime stage holds `dist/wasm/` only and ends with `node dist/wasm/verifier.mjs`, so an image that cannot run its Wasm does not build. A change to `src/` or `frontend/` does not rebuild the `wasm` stage.
- **The example module** (AD-rust-8): `rust/modules/exemple` exports `fnv1a(text: &str) -> u32` and `version() -> String`. The pinned vector is `fnv1a("kanevas")`, computed by the Rust test and written as a literal in the three test layers. It is the template to copy and nothing deletes it.

## Adding a module

1. `cargo new --lib rust/modules/<name>`, set `crate-type = ["cdylib", "rlib"]`, `wasm-bindgen` as a dependency (the workspace version), `#[wasm_bindgen]` on the exports.
2. Write Rust tests in the crate (`#[cfg(test)]`); they join the suite on their own (layer 1 below).
3. Run `npm run build:wasm` (it passes `--locked`: commit the updated `rust/Cargo.lock` with the new crate; the output goes to `rust/target`, and `CARGO_TARGET_DIR` is ignored). The module appears in `rust/pkg/<name>/`. Server: `await chargerModule<typeof import(…)>('<name>')`. Browser: add the module to the `Modules` interface and the `importeurs` table of `frontend/src/wasm/charger.ts`.
4. Add one JS test per side that pins a value computed by the Rust test (`src/wasm/image.test.ts` already checks the Dockerfile `ARG`s against `rust-toolchain.toml` and `Cargo.lock`). Nothing else changes: not `package.json`, not the Dockerfile, not `.sdlc.yaml`, not the scripts.

## Proof and its limits

Three layers of test, all in the attested suite (AD-rust-6):

1. `cargo test --workspace --locked` natively. `src/wasm/cargo.test.ts` runs it once and declares one `node:test` test per Rust test it reports, so every Rust test is its own line of `resultats.tap`; a Rust failure shows by name and a build error fails the file.
2. `src/wasm/exemple.test.ts`: the module loaded by the server loader returns the pinned values.
3. A browser test in the Playwright harness (`src/e2e/`) loads the proof page in Chromium and reads the same pinned values. It needs Playwright and Chromium like every screen test.

The proof page is not a product screen (AD-rust-7): `frontend/src/wasm/essai/index.html` and `essai.ts`, served only by a Vite dev server that the test starts (random port); the production `vite build` has the single entry `index.html`, so the page is neither built, routed, in the sidebar nor registered in `registre.ts`. A second configuration, `frontend/vite.essai.config.ts`, builds only that page into a temporary directory for the built-app test: it serves the page through the application's static handler (`FRONTEND_DIR`) and checks the hashed asset's content type (`application/wasm`) and its magic bytes (AD-rust-9).

The application sets no site-wide `Content-Security-Policy` (only `routes/fichiers.ts` and `routes/cartes.ts` set one, on served user files). If one is ever added it must allow `'wasm-unsafe-eval'` for the application's own scripts; the proof page's test fails the day it does not.

The chain's pods carry the toolchain (`cargo`, `rustc`, the `wasm32-unknown-unknown` target, `wasm-bindgen` at the pinned version), not this repository (AD-rust-10): the repository declares what it needs and `build:wasm` fails with the missing tool's name; it installs nothing. The pods have no Docker: the image build is played by the `v*` tag workflow, so the Dockerfile stage is proven by the first tagged build and not by the suite, which runs the same `scripts/rust-wasm.sh` so that only the container wrapping stays untested before a tag.
