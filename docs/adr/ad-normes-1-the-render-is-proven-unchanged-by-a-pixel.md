# AD-normes-1 — The render is proven unchanged by a pixel-identical board, before being the `main` the branch stands on

## Status

In force.

## Context

[`kanevas-carte-normes`] The code of the map delivered in v0.65.0 (galaxy and systems drawn after the reference map, the Rust render engine, the 3D view) is reviewed, cleaned and tested after the fact; nothing it draws may move. Binds: AD-crateres-5 and the board of the 3D view (`scripts/planche-vue3d.mjs`), whose method it extends to the two maps.

Prevents: a clean-up that shifts a pixel nobody looked at; a « same render » judged by eye on two lossy pictures; a golden image in the suite that breaks at every legitimate change of the engine (AD-aspects-reliefs-2).

## Decision

`scripts/planche-carte.mjs` — a tool, not a test, never played by the suite, with the system's Playwright (`scripts/playwright.mjs`, no dependency added) — starts the stub of a **built** checkout (`--racine`), seeds the same fixed content with fixed seeds, and captures as **PNG** (lossless) a fixed list of views:

1. the galaxy map (E-21): the whole sample galaxy, a close zoom on a zone, a route with its type of link and the halo, a hidden system as the GM sees it;
2. at least four system maps (E-23), each opened as « Ouvrir le système » opens it, then at one closer zoom: a single star with rocky planets and moons; a ringed gas giant with moons; a belt, a gas cloud and a comet with its trajectory; a binary star with a transition zone, jump points and elements (a ship, a station, a field of asteroids `amas`);
3. the 3D view of a body's panel, in the poses of the planets of `planche-vue3d.mjs` (its lists and gestures are imported from it, not copied);

each in the dark and the light theme at 1280 × 800, and the galaxy and one system also at 390 × 844, with reduced motion, a fixed clock and the capture taken once the map says it is drawn (sharp illustrations, no pending render). `images --racine <dir> --serie avant|apres --sortie <dir>` writes the pictures; `comparer --sortie <dir>` compares each view **pixel for pixel on the decoded RGBA** (never the file bytes) and writes the page (`--page <file>`, by default `docs/maquettes/carte-normes.md`): one line per view, its two SHA-256 of the RGBA, the count of differing pixels, and the « après » picture as a JPEG in the folder named like the page (`docs/maquettes/carte-normes/`); a differing view also gets its « avant » JPEG and a difference picture. The exit code is 0 only when every view is identical.

**Avant** is always an extraction of `git merge-base HEAD origin/main` — the `main` the branch stands on, so a change of render merged on `main` meanwhile is in both series — built in a worktree; **après** is the branch. A view that two `images` runs of the **same** tree do not give identically is a defect of the tool (clock, seed, wait), fixed in the tool, never in the product; it is not kept in the list until it is stable, and the page names it.

## Rejected options

a golden image in the tests (AD-aspects-reliefs-2); comparing the JPEGs of `planche-vue3d.mjs` (lossy: a sameness that hides a shift); a tolerance on the difference (a drift of one pixel per clean-up adds up); v0.65.0 as « avant » (the six features shipped since changed the render on purpose).

## Consequences

Every task of `kanevas-carte-normes` that changes code of the maps or of the engine plays `images` on both trees and `comparer` before it hands over, and copies its summary into its review; only the first task (the tool's) and the last one commit the page, the others write it outside the repository (`--page`). A finding whose fix would move a pixel is not fixed by the feature (its scope excludes any change of the render): it is written down with that reason. Its index is in `docs/systemes/carte-spatiale.md`.
