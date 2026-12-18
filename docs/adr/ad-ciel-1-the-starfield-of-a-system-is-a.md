# AD-ciel-1 — The starfield of a system is a pure function of the system's key and a tile; the `voile` only tints it

## Status

In force.

## Context

Binds: B-115, AD-rendu-1, AD-rendu-5, AD-rendu-6.

Prevents: a sky that moves at each load, a grain that grows with the zoom, a tint that is a colour literal, two files writing the same sky.

## Decision

`frontend/src/outils/swn/galaxie/fond-systeme.ts`, pure (no DOM, no clock, no `Math.random`), holds `tuilesDuCiel(largeur, hauteur, decalage)` (the integer tiles `(i, j)` covering the screen, the sky being laid out in **screen space**) and `etoilesDeTuile(cle, i, j)`: `ETOILES_PAR_TUILE = 240` stars `{ x, y, r, l, teintee }` (`x`, `y` in [0, 1) of the tile, `r` in [`ETOILE_MIN_PX = 0,4`; `ETOILE_MAX_PX = 1,4`] pixels, `l` a brightness in [0,3; 1], `teintee` true for about `PART_TEINTEE = 0,3` of them) drawn from `flux(cle + ':' + i + ':' + j)` — the browser's deterministic stream of `carte-geometrie.ts` (FNV-1a then mulberry32), which is the `hash32(clé + ':' + tuile)` rule of AD-rendu-5 in the form the browser already has; **`-galaxie-fond` writes `fond-etoile.ts` at the same time, so the system's sky is a file of its own** (the two share the rule, not the file; no merge conflict between the two chains). `TUILE_CIEL_PX = 512`; the tile grid moves by `PARALLAXE = 0,1` of the pan (`decalage = pan × PARALLAXE`) and **not at all by the zoom** (a star is the same pixel at every zoom: AD-rendu-1); `cle` is the system's `q:r` key, so two systems have two skies and a reload the same one. The canvas draws the grains first, under every other pass, as 1 to 2 px squares by brightness (`fillRect`, never a path per grain); a `teintee` star takes the `voile`, the others the sky's neutral star token (AD-rendu-6: `--ciel-etoile`, the gardien's verdict); the veil also washes the sky with one radial gradient of `voile` at `OPACITE_VOILE = 0,14` over the background, centred on the star's side. A system without `voile` has the neutral sky (no wash, no tinted star). The `voile` is **data** (the GM's `#rrggbb`), never a token; a value that is not `#rrggbb` is treated as absent.

## Rejected options

scaling the starfield by the zoom (the very defect of AD-rendu-1); one tile of fixed size in world space (the stars would leave the screen with the pan); a background image (a file for a derived thing).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
