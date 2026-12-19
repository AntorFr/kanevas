# AD-nuit-1 — The night side is drawn from three keys of the table, by the pass that already shades the body, and no body without them changes

## Status

In force.

## Context

Binds: B-124, AD-rendu-3, AD-aspects-reliefs-1 and -2.

Prevents: lights that show on the lit side, a second pass that re-lights the picture, a cache that moves for bodies with no light, a « force » that has no measurable effect.

## Decision

`villes`, `lueur` and `force_lueur` (`docs/systemes/carte-spatiale.md`, « The night side ») are rows of `NOUVELLES` (kinds `tellurique`, `verrouillee`); they are drawn in the shading pass of `rendu/corps.rs` as an **emission** added with the surface's own `emis`, weighted by the night amount already computed there (`1 − eclair`: the terminator's band and the ring's shadow count as night and fade the lights in), so a **fully lit pixel** (`eclair` = 1) gets a zero term and is the same bytes as without the keys; « lit side » in the tests means these pixels, « night side » the pixels where `eclair` is 0; the core's tests approximate both by zones of the disc (`x` ≤ −0.75 for the night, ≥ 0.55 for the day) and never read `eclair`. A locked world has no sea (its level is finite-low in the pass), so its cities and glow cover all of its surface. The cities lie on land only (the height field above the sea level), the glow on land and shallows; both read the seed after every draw that exists. `force_lueur` multiplies both emissions; a neutral value (`villes` 0, `lueur` 0, or absent keys; `force_lueur` has default 1 and changes nothing without `villes` or `lueur`; at 0 it draws neither light) leaves the bytes untouched. `VERSION_RENDU` is **not** raised: a body that carries none of the keys draws as before, and a body that carries one changes its aspect and so its cache key (AD-aspects-socle-1); the previous « lights stay out » was a choice of the port, lifted by Monsieur on, and the slice's release note says that the core's behaviour changes (B-124) for bodies that carry the keys. The slice's tests are of the image (a mean luminance of the night side, nothing of the lit side), never of a reference picture.

## Rejected options

a pass of its own over the finished picture (it would not know the terminator's fade and would light fully lit pixels); one setting for the cities and one for the glow (the reference has one `force_lueur`); a colour key (out of the slice); raising `VERSION_RENDU` (it would move the cache of every body for nothing).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
