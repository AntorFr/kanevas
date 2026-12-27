# AD-comete-pose-1 — One pose per comet, drawn from its seed by one function, read by the illustration and the photograph

## Status

In force.

## Context

Monsieur, 2026-12-18 (« comme Éneria, pose tirée au hasard »): in a comet's illustration (`ciel::comete`) and its photograph (`ciel::comete_photo`), the pose is drawn from the comet's seed as the reference draws it (astres.py `scene_comete`, its `Reglages` draws `cote`, `direction` and `vue`) when the aspect does not set it. Until this slice the pose was read from `sens` (the comet's way round its star, which the system map draws as its trajectory): the head high on the side of `sens`, the tails on the other side at a fixed 37° below the horizontal (`(ax, ay) = (−sens · 0.8, 0.6)`), always seen from the side unless `vue: "face"`. A photograph shows no motion: the side and the angle are only the viewer's point of view. No screen, no route, no stored data and no aspect key changes; only the comet's pictures move (`VERSION_RENDU` + 1). The system map (top view `ciel::comete_dessus`, trajectories and tails of `carte-geometrie.ts`) keeps reading `sens` and keeps its bytes.

*Binds*: AD-carte-1 (the comet's illustration and photograph), AD-aspects-reliefs-1 (`vue` is a key of `NOUVELLES`, out of the seed). *Prevents*: an illustration and a photograph of one comet in two poses; a pose that moves the top view's draws; a pose that still follows `sens`.

## Decision

`ciel::pose(c: &Ctx) -> Pose { cote: f32, angle: f32, vue: f32 }` is the only reader of the pose; the core exposes it to Rust only as `rendu::pose_comete(entree_json) -> Result<Pose, ErreurRendu>` (the same `contexte` as the drawings, for the tests and the sheet's example `examples/poses_cometes.rs`), never in Wasm; `lumiere_comete` (so `comete` and `comete_photo`) and the star's glow of `comete_photo` read it, and neither reads `sens` any more. It draws from a stream of its own, `Flux(hache(c.graine ^ SEL_POSE))` with a new constant salt, three draws always in this order: `cote` = +1 (tails to the right) when the first draw is below 2/3, else −1 (the reference's `choix=['droite', 'droite', 'gauche']`); `angle` = −5° + 70° × the second draw (the reference's `plage=(-5, 65)`, the tails' axis below the horizontal for a positive angle, y down); `vue` = 0.9 × the third draw (the reference's `plage=(0.0, 0.9)`: 0 side view, 0.9 nearly head-on), **except** when the aspect sets `vue`: `"profil"` gives 0 and `"face"` gives 1 (its meaning since `aspects-reliefs`, kept). The three draws are made even when `vue` is set, so a comet keeps its side and angle whatever its `vue`; and since `vue` is out of the seed (`NOUVELLES`), a comet with `vue: "face"` has the side and angle of the same comet without it. The seed is the canonical aspect's (`rendu/mod.rs` `contexte`: `type` and `aspect` minus the keys of `NOUVELLES`, the sign of `courbure` dropped) and does not depend on the side nor the picture's size: the illustration at any side and the photograph at any size draw the same pose. `sens` stays in the canonical aspect like every key the system draws: two comets that differ only by `sens` are two comets with two seeds, so two independent poses (nothing ties the side to `sens` any more); taking `sens` out of the seed would move the top view's draws (`stries`, `finesse`), which this slice keeps. The existing stream `Flux(hache(c.graine ^ 0xc0e7_e7e5))` (`stries`, `finesse`, shared with the top view) is not touched: its draws and their order stay, so `comete_dessus` keeps its bytes.

## Rejected options

drawing from `c.flux` (it hashes the side: the illustration at 256 px and the photograph would disagree); adding the draws to the stream `0xc0e7_e7e5` (a change of order there moves the top view); keeping `sens` as the side and drawing only the angle (Monsieur's decision: the pose is the point of view, not the motion); a new aspect key to set the side or the angle (out of the slice: no new setting in the editor nor the format).

## Consequences

The rule is written in the page of the map's rendering (`docs/systemes/carte-spatiale/rendu.md`, the comet's pose) that cites this decision.
