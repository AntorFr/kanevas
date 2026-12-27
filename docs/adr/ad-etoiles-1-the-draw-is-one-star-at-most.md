# AD-etoiles-1 — The draw is one star at most per block, at a drawn place, not one test per hexagon

## Status

In force.

## Context

Binds: AD-138, B-86, G-3 (superseded for the draw), G-4.

Prevents: a port that keeps Kanevas's per-hexagon test, which moves every star of Éneria.

## Decision

for a block `(bx, by)` of `TAILLE_BLOC` = 5 hexagons a side, `R = rng(hash32(graine + ':' + bx + ':' + by))`; `t = R()`, `dq = 1 + floor(R() * 3)`, `dr = 1 + floor(R() * 3)`; the candidate is `(5bx + dq, 5by + dr)` (so a star is never on the edge of a block); the block holds that star if `t < densité(candidate)` and the candidate is not excluded (AD-etoiles-2); otherwise nothing. The star carries `taille = 0.65 + 1.45 · u^2.6` with `u = rng(hash32('taille:' + q + ',' + r))()` and a class letter `lettreDe` (`M K G F A B`, thresholds `.30 .55 .75 .88 .96`, from `rng(hash32('couleur:' + q + ',' + r))()` plus `(taille − 1) · .12`, clamped to `[0, .999]`). `hash32` works on the UTF-16 code units of the string with 32-bit wrapping products, as `Math.imul` does; `rng` is mulberry32 as written. The Box-Muller `gauss` helper of `generateur.js` is used by no draw of the galaxy or of a system and is not ported (YAGNI; the renderer slice adds it if it needs it).

## Rejected options

sampling per hexagon with the new PRNG — not Éneria's places.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
