# AD-carte-1 — `rendu` is a module of the one crate; its one entry is `dessiner_astre(aspect_json, cote, version_rendu)` (amended by AD-aspects-socle-1: two optional parameters `angle` and `lumiere` follow)

## Status

In force.

## Context

Binds: AD-139, AD-140, AD-149.

Prevents: a second crate, a renderer that reads the database or a clock, a thumbnail and a high-definition image that do not show the same body.

## Decision

`rust/modules/coeur` gains the module `rendu` (a module added, never a second crate; the Wasm artifact and its loaders are those of the socle and of `-etoiles`). `dessiner_astre(aspect_json, cote, version_rendu) → octets RGBA` (`cote` in pixels, 16 to 2048); the aspect is the object the generator already returns for a body (`type`, `taille`, `aspect`: palette, relief, light and atmosphere parameters) merged over the **default catalogue of aspects** of the core (the types and palettes of `astres.yaml`, held only in the core, AD-147). The renderer reads nothing but its arguments and draws its random streams from a hash of `(aspect canonique, cote)` seeded generator of its own: **same aspect, same side, same version → same bytes**; a modified aspect → other bytes. The families are those of `astres.py` (star with corona, tellurique, verrouillée, glace, rocheux, lave, gazeuse, ceinture/champ d'astéroïdes, comète, nébuleuse, anomalie); lighting with terminator and rim light, atmosphere glow, ring shadow and star corona are *parameters of the aspect with core defaults*, none a new family (AD-149). `VERSION_RENDU` is a constant of the core, in the cache hash (AD-142): a better rendering moves no body. A `dessiner_astre` called with an unknown `type` or an out-of-range side returns an error value, never a panic. A low-resolution version is the same function at a small `cote`, blurred by the screen, not a second drawing.

## Consequences

The rule is written in the page of the spatial map that cites this decision.

*Amended by `kanevas-moteur-crateres` (2026-12-18): the entry of `dessiner_astre`, `dessiner_scene` (and its `mere`) and `dessiner_cartes` carries the body's `taille`, out of the seed, which scales its craters; craters are relief only, with a cellular layer of small ones; `VERSION_RENDU` 4 → 5 (AD-crateres-1 to -5).*
