# AD-rendu-3 — The core draws the vocabulary of the correspondence table; the core accepts core keys only, and says what it does not know

## Status

In force.

## Context

Binds: B-114, AD-carte-1, AD-139, AD-131.

Prevents: the reference's names copied with another meaning (sea, clouds, caps, relief), a setting dropped in silence, a public repository that holds the private converter.

## Decision

`valider_aspect` (`coeur`, module `edition`, `edition/aspect.rs`) accepts the keys of the table of `docs/systemes/carte-spatiale.md` (each with a bound and a test of the picture, one by one: `anneau`, `calottes` as a quantity, `crateres_nombre`, `graine`, `lueur`…). **The conversion from the reference vocabulary is the format's contract, applied by the producer of the atlas (the script stays in its private repository, AD-131, « Hors » of the epic)**; the Kanevas import reports every key of an `aspect` the core does not know under `non_rendu` with its path (the body is imported, never refused for it: B-114, the report is capped like the batch's). `graine` is always sent (the import writes `graine_de(id)` when absent, a body without one never draws like its neighbour); a body without `anneau` has no ring (the engine's random ring at 28 % is removed: **amends AD-carte-1's parameters with core defaults**, a version change). The lit side is turned toward the star and the picture is tinted by its light: parameters of the call (`angle`, `lumiere`) passed by the screen, not stored. `VERSION_RENDU` is raised once by the slice that changes a picture (all caches move together, AD-142). The core's tests are those of AD-carte-1 plus a **measured-value test per row of the table** (a formula is tested, never a table read back).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
