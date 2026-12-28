# AD-systeme-1 — The port reproduces the *structure*, not the pictures

## Status

In force.

## Context

Binds: AD-140, AD-141, AD-148, B-88.

Prevents: a port that drags the sprite library of Éneria (`vignettes/`, `bibliotheque`) into the data.

## Decision

the core draws with Éneria's defaults (`R` absent: `tailles` .035, `echelle` 3, `lune` .5, `pas_local` .45, star `rayon = .2`); each `tirage(cle, aspect)` is `rng(hash32(cle + '|' + aspect))` with `cle = q + ',' + r`; every rounding is `r2`/`r3` of the source, with JavaScript's `Math.round` (half up, so `floor(x + .5)`, not Rust's `round`). The fields of the source that name a sprite (`vignette`, `marge`, `teinte`) are not ported; `anonyme` is not a field: a drawn body has `nom` null. The draw yields **no anomaly** (Éneria's draw has none; `anomalie` is a type a GM or an import gives, AD-150 only forbids hiding it). The default `valeurs` and `version_generateur` = 1 are the core's constants until `-reglages` adds `swn_reglages`; `lireInterieur` then reads them from there without a change of contract.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
