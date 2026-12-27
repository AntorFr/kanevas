# AD-crateres-1 — The largest crater is a law of the body's `taille`, read from the entry of every drawing

## Status

In force.

## Context

[`kanevas-moteur-crateres`] Binds: AD-carte-1, AD-142.

Prevents: one crater scale for a moon of 400 km and a planet, a second notion of a body's size, a 3D view and a photograph of one body with two crater scales.

Monsieur, 2026-12-17: on a cratered body (a `rocheux` sphere, and a `glace` body with `cratere_glace`), craters at the scale of the body — a largest crater tied to the body's size (large on a small moon, about 7 % of the diameter on a body like the Moon), many more small craters through a cheap layer of detail, the relief shown by shading rather than by dark floors — wherever the core paints the body (`corps::Peintre::materiau`: thumbnails, photographs, the maps of the 3D view). Until this slice the core reproduced the reference exactly (`crateres(rmin = 0.02, rmax = 0.22)`, a power draw of exponent 2.2, the largest crater 22 % of the diameter whatever the body, 60 to 200 craters, the floors darkened even in full light).

## Decision

the entry of `dessiner_astre`, `dessiner_scene` (the body and its `mere`) and `dessiner_cartes` is `{"type", "taille"?, "aspect"?}`; `taille` is the body's row value (`swn_astres.taille`, the size the map draws it at and the 3D view sizes a moon by, AD-carte-1). It stays **out of the seed** (the canonical aspect is `type` and `aspect` only, as before: the same body at another size has the same craters in the same places, only their scale changes) and is read once, by `corps::preparer`, as the largest crater's radius `rmax` (radians on the unit sphere, so the share of the diameter a crater spans): `rmax(s) = 0.07` for `s ≥ TAILLE_LUNE = 0.04`, absent, not a finite number or not positive; `rmax(s) = min(0.30, 0.07 · (0.04 / s)^0.9)` below (0.131 at 0.02, 0.244 at 0.01, the cap 0.30 from about 0.008). The pivot is calibrated on the sizes the product gives: a moon is drawn and added at 0.042 to 0.058 (`DEFAUT_TAILLE.lune` 0.05, a body like the Moon), a planet at 0.085 to 0.14; a GM who gives a moon a smaller `taille` makes it a small moon with large craters. The pure `rayon_max_crateres(taille: Option<f64>) -> f32` of `rendu/corps.rs` is the law's only place, tested on literal values. The callers pass `taille`: `illustration.ts` (already for the body; its `mere` gains the planet's `taille`), `PanneauCorps.tsx` (`entreeScene`, its `mere` likewise) and `vue-3d.ts` (`entreeCartes(type, taille, aspect)`, for the body and each of its moons); the server's cache hash already holds the whole entry, so a new `taille` is a new picture. A body drawn without `taille` (the catalogue's override screen, `aspectADessiner`, sends 1) is drawn as a body like the Moon.

## Rejected options

a new aspect key for the size (a second size beside `taille`, absent from every generated body, so every moon would stay Moon-like); the body's `genre` (the renderer does not receive it, and a moon and a small moon are both `lune`); putting `taille` in the seed (resizing a body would move every crater).

## Consequences

The sheet of the slice, before and after, is `docs/maquettes/crateres.md`; the table of aspect keys (`docs/systemes/carte-spatiale/rendu.md`) says what `cratere`, `crateres_nombre` and `cratere_glace` mean since render version 5.
