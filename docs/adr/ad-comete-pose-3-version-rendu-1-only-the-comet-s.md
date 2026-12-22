# AD-comete-pose-3 — `VERSION_RENDU` + 1; only the comet's illustration and photograph move; the proof is a sheet of comets before and after

## Status

In force.

## Context

*Binds*: AD-142, AD-crateres-5 (the same form of proof). *Prevents*: two cached pictures of one comet under one version; a body other than a comet moved; a slowdown nobody measured.

## Decision

`VERSION_RENDU` goes up by one from its value on `main` when the slice is built (5 after `kanevas-moteur-crateres`, so 6). `tests/empreintes_v2.rs` takes again the comet's digest and keeps every other one; `tests/comete_dessus.rs` and a digest of `comete_dessus` taken before the change prove the top view unchanged. The tests that placed the head by `sens` (`photo_etoile_comete.rs`) or compared a comet without `vue` to `vue: "profil"` (`aspects_reliefs_etoiles.rs`) are rewritten on the pose: with `"profil"` set (vue 0) the measured tests of `courbure`, `vue` and the fade keep their meaning. The sheet is `scripts/planche-cometes.mjs`, run as `node --import tsx scripts/planche-cometes.mjs --sortie <avant|apres>` with `WASM_DIR` on the build to draw (no test, no new dependency: the core loaded by `src/wasm/charger.ts`, the encoder of `src/services/swn/webp.ts`): twelve comets of different seeds — the first ten comets the core draws (`tirer_systeme(q, 0, 0.8, "K", version_generateur_courante(), "{}")` for q = 0, 1, 2, … in turn, the system's comet when it has one; the generator is the same in both builds, so both draw the same comets), the first of them again with `vue: "face"` and with `vue: "profil"` — each as its illustration 512 px and its photograph 1024 × 768, in WebP under `docs/maquettes/comete-pose/`, with, for each, the pose drawn (side, angle in degrees, vue, read by `cargo run --release --example poses_cometes` from the comets' entries; « — » before) and the median of five photographs in milliseconds; `docs/maquettes/comete-pose.md` shows before beside after with those values, the median of the medians before and after and their ratio, the commit and the machine. The script draws each comet twice and refuses to write if the two drawings differ.

## Rejected options

a golden image in the tests (any change of the engine breaks it, AD-aspects-reliefs-2); a timing test in the suite (a loaded pod would fail it at random).

## Consequences

The rule is written in the page of the map's rendering (`docs/systemes/carte-spatiale/rendu.md`, the comet's pose) that cites this decision.
