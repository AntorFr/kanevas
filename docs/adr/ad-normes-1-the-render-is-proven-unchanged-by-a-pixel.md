# AD-normes-1 — The render is proven unchanged by a board, maps pixel-identical and the 3D view within a named bound, the « before » being the `main` the branch stands on

## Status

In force. Amended on 2026-12-22 by Monsieur's decision on the arbitration of `kanevas-carte-normes-planche`: the 3D view is compared within a named bound (it was exact). Amended on 2026-12-24 by Monsieur's decision on the arbitration of `kanevas-carte-normes`: the bound of levels is 40 (it was 20).

## Context

[`kanevas-carte-normes`] The code of the map delivered in v0.65.0 (galaxy and systems drawn after the reference map, the Rust render engine, the 3D view) is reviewed, cleaned and tested after the fact; nothing it draws may move. Binds: AD-crateres-5 and the board of the 3D view (`scripts/planche-vue3d.mjs`), whose method it extends to the two maps.

Prevents: a clean-up that shifts a pixel nobody looked at; a « same render » judged by eye on two lossy pictures; a golden image in the suite that breaks at every legitimate change of the engine (AD-aspects-reliefs-2).

## Decision

`scripts/planche-carte.mjs` — a tool, not a test, never played by the suite, with the system's Playwright (`scripts/playwright.mjs`, no dependency added) — starts the stub of a **built** checkout (`--racine`), seeds the same fixed content with fixed seeds, and captures as **PNG** (lossless) a fixed list of views:

1. the galaxy map (E-21): the whole sample galaxy, a close zoom on a zone, a route with its type of link and the halo, a hidden system as the GM sees it;
2. at least four system maps (E-23), each opened as « Ouvrir le système » opens it, then at one closer zoom: a single star with rocky planets and moons; a ringed gas giant with moons; a belt, a gas cloud and a comet with its trajectory; a binary star with a transition zone, jump points and elements (a ship, a station, a field of asteroids `amas`);
3. the 3D view of a body's panel, in the poses of the planets of `planche-vue3d.mjs` (its lists and gestures are imported from it, not copied);

each in the dark and the light theme at 1280 × 800, and the galaxy and one system also at 390 × 844, with reduced motion, a fixed clock and the capture taken once the map says it is drawn (sharp illustrations, no pending render). `images --racine <dir> --serie avant|apres --sortie <dir>` writes the pictures; `comparer --sortie <dir>` compares each view **on the decoded RGBA** (never the file bytes) and writes the page (`--page <file>`, by default `docs/maquettes/carte-normes.md`): one line per view, its two SHA-256 of the RGBA, the count of differing pixels, and the « après » picture as a JPEG in the folder named like the page (`docs/maquettes/carte-normes/`); a differing view also gets its « avant » JPEG and a difference picture.

- **Map views** (galaxy, systems, the 390 px views) are compared **pixel for pixel**, with no tolerance, and are captured on the frame of the map alone (no viewport edge, no rounded corner of the frame against it).
- **Views of the 3D view, and only they**, are compared within a **bounded tolerance named on the page**: at most **100** differing pixels, each differing by at most **40** levels on any RGBA channel, the **night face of the planet excluded** from the comparison. The page states the bound, the rule that draws the excluded night face (computed by the tool from the two pictures (a pixel whose brightest channel is at most 40 in both, which takes the dark sky too), the same for both series) and, per view, the count of excluded pixels and of differing ones. A 3D view is captured only once its fine textures are loaded.

The exit code is 0 only when every map view is identical and every 3D view is within its bound.

**Avant** is always an extraction of `git merge-base HEAD origin/main` — the `main` the branch stands on, so a change of render merged on `main` meanwhile is in both series — built in a worktree; **après** is the branch. A map view that two `images` runs of the **same** tree do not give identically, or a 3D view they do not give within its bound, is a defect of the tool (clock, seed, wait, frame), fixed in the tool, never in the product; it is not kept in the list until it is stable, and the page names it.

The bound is there because WebGL under SwiftShader does not redraw the 3D view the same way twice: two runs of the same tree measured 6 to 54 differing pixels of 3 to 19 levels per pose, always on the night face (and one pose 7,800 more while a fine texture arrived, hence the wait); two series of the same head later differed by up to 29 levels on the edge of the terminator (16 to 39 pixels). The bound of levels stands well above that noise, not at its edge, and the count of pixels is what catches a real change: a real change of render touches thousands of pixels (a constant of the ring's light changed: 18,975); the tool proves the 3D comparison still catches one (a constant of the 3D view changed in a throwaway checkout makes `comparer` exit 1, the view named).

## Rejected options

a golden image in the tests (AD-aspects-reliefs-2); comparing the JPEGs of `planche-vue3d.mjs` (lossy: a sameness that hides a shift); a tolerance on the map views (a drift of one pixel per clean-up adds up: the maps render identically from run to run, so they get none); leaving the 3D view out of the pixel proof, to the eye on the JPEGs of `planche-vue3d.mjs` (the clean-up touches the 3D view's code too, which would then have no automatic check — Monsieur, 2026-12-22); v0.65.0 as « avant » (the six features shipped since changed the render on purpose); a bound of levels at the edge of the measured noise (20, then about 32: the next series crosses it — Monsieur, 2026-12-24); excluding the edge of the terminator from the comparison (blind where a defect of light would show — Monsieur, 2026-12-24); accepting an intermittent exit 1 (a proof that fails on noise proves nothing — Monsieur, 2026-12-24).

## Consequences

Every task of `kanevas-carte-normes` that changes code of the maps or of the engine plays `images` on both trees and `comparer` before it hands over, and copies its summary into its review; only the first task (the tool's) and the last one commit the page, the others write it outside the repository (`--page`). A finding whose fix would move a pixel is not fixed by the feature (its scope excludes any change of the render): it is written down with that reason. Its index is in `docs/systemes/carte-spatiale.md`.
