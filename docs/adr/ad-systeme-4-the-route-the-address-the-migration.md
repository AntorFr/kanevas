# AD-systeme-4 — The route, the address, the migration

## Status

In force.

## Context

Binds: AD-141, AD-51, the tool's scope.

## Decision

`GET /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r` in the guarded scope of the tool (same `garde('swn/galaxie')`, same `lire` wrapper); a non-integer `q`/`r` is `introuvable`, never a 400 that tells the hexagon is parsed. E-23's address is `/univers/:id/outils/swn/galaxie/:gid/interieur/:q/:r`, the tool's own suffix mechanism (its `verifier` is that very read: a refusal stops the page, « Page introuvable. »; the tool's code is not requested). The migration (numbered at the merge, AD-51) creates `swn_astres` and `swn_formations` as `docs/systemes/carte-spatiale.md` writes them (CHECKs included; `fiche_id` nullable, `ON DELETE SET NULL`; `UNIQUE (systeme_id, cle)`; `version_importee` null) and adds `swn_systemes.transition` (real ≥ 0, nullable); the existing rows stay as they are. `swn_elements`, `swn_reglages`, `swn_aspects` come with their slices.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
