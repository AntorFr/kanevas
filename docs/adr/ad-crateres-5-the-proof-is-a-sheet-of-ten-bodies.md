# AD-crateres-5 — The proof is a sheet of ten bodies before and after, with the speed measured, kept as a reference mockup

## Status

In force.

## Context

[`kanevas-moteur-crateres`] Binds: AD-crateres-1 to -4.

Prevents: a look judged on nothing, a slowdown nobody measured.

## Decision

`scripts/planche-crateres.mjs`, run as `node --import tsx scripts/planche-crateres.mjs --sortie avant|apres|page` (no test, no new dependency: the core loaded by `src/wasm/charger.ts`, whose `WASM_DIR` chooses the build, and the encoder of `src/services/swn/webp.ts`) draws ten fixed bodies — rocky moons at `taille` 0.006, 0.012, 0.025 and 0.05 (a body like the Moon), rocky planets at 0.105 and 0.14, a moon in front of its planet, `cratere` 0.3 and `crateres_nombre` 600 on a Moon-like moon, an icy body with `cratere_glace` 1 — as photographs 1024 × 768 under the photographs' light and as thumbnails 512 px lit from the side (`angle` 0, the terminator across the disc, where the light grazes), writes them as WebP into `docs/maquettes/crateres/<avant|apres>-<n>-<photo|vignette>.webp`, and prints for each its largest crater's share of the diameter (`apres`: the Wasm export `rayon_max_crateres(taille)`, the law's own function; `avant`: the reference's 0.22, which the build of `main` has no export to tell) and the median of five renders of its photograph in milliseconds. `avant` is drawn by the build of `origin/main` before the slice (a worktree's `rust/pkg/`, passed by `WASM_DIR`; its entries ignore `taille`), `apres` by the slice's, in one session on one machine so the timings compare. `docs/maquettes/crateres.md` is the sheet: the forty pictures, before beside after, each body's entry, its largest crater, and both timings; the slice's acceptance reads it: the largest crater of the Moon-like body at most 0.07 of its diameter, small craters making the texture, no crater floor darker than its ground in full light, and the median photograph time over the ten bodies at most 1.25 times the `avant` one.

## Rejected options

a golden image in the tests (AD-aspects-reliefs-2: any change of the engine breaks it); a timing test in the suite (a loaded pod would fail it at random).

## Consequences

The sheet of the slice, before and after, is `docs/maquettes/crateres.md`; the table of aspect keys (`docs/systemes/carte-spatiale/rendu.md`) says what `cratere`, `crateres_nombre` and `cratere_glace` mean since render version 5.
