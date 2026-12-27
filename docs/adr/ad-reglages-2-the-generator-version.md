# AD-reglages-2 — The generator version: the row, a legacy constant, a core list

## Status

In force.

## Context

Binds: AD-148.

Prevents: a release moving a running galaxy; a galaxy created later drawn with a version that does not exist.

## Decision

the core exports `VERSIONS_GENERATEUR` (today `[1]`) and `VERSION_GENERATEUR_COURANTE` (its last). `swn_reglages.version_generateur` is the version a galaxy draws with; **a galaxy with no row draws with 1** (`VERSION_GENERATEUR_ORIGINE`, a constant of the service: every galaxy existing at the migration is that case, no backfill); `creerGalaxie` inserts its row with `VERSION_GENERATEUR_COURANTE`. `tirage-etoiles.ts` and `lireInterieur` read `reglagesDe(galaxieId)` (`services/swn/reglages.ts`, the only reader and writer of `swn_reglages` and `swn_aspects`, a source-scan test as `-edition` has) instead of the constant 1 of `-etoiles`/`-systeme` and its cache key: the cache key of stars gains nothing more than that version (`valeurs` cannot move a star, below). A version unknown to the core is `invalide` (`champ: 'version_generateur'`, « Version inconnue. ») at the service **and** at the core. The interface offers « Passer à la version N… » only when `VERSIONS_GENERATEUR` holds a version above the galaxy's; with one version known (today) the control does not exist, and the sentence « Version du générateur : 1 » is read-only text.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
