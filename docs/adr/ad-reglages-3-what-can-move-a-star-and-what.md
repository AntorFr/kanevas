# AD-reglages-3 — What can move a star, and what cannot, by construction

## Status

In force.

## Context

Binds: AD-141, AD-etoiles-2, the criterion of the slice.

Prevents: a frequency slider that silently relocates the stars.

## Decision

the core's draw of stars (`generation`, `-etoiles`) takes `(graine, version, densites, exclus)` and **no `valeurs`** — its signature is the proof; `valeurs` enter `tirer_systeme` only, which takes `(q, r, taille, lettre, version, valeurs)` and is called only for a hexagon the draw already gave. So: seed, density by default, zone densities and the version can move drawn stars; `valeurs` and aspects never. A defined system is rows: no setting reads them, `reglagesDe` is not called by `ecriture-systeme.ts` (a source-scan test fails otherwise), and the **anchoring** writes `tirer_systeme` with the settings of that moment — after it, the system is frozen (AD-141). The density by default stays in `swn_galaxies.densite_defaut` (AD-etoiles-7) and is written by the galaxy's service as today; E-24 shows it and applies it **in the same request** as the settings (AD-reglages-5), nothing is copied into `swn_reglages`.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
