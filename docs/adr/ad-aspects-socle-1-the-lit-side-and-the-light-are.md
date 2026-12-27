# AD-aspects-socle-1 — The lit side and the light are two optional parameters of the call, in the cache key; `dessiner_astre` stays the one entry

## Status

In force.

## Context

Binds: B-114, AD-rendu-3, AD-carte-1, AD-carte-2, AD-139.

Prevents: an angle stored in an aspect (two views of one body would disagree), a second render path for the map, a cache that serves the lit side of another view.

## Decision

`dessiner_astre(aspect_json, cote, version_rendu, angle, lumiere)` — `angle` an optional number (degrees, `[0, 360)`, the direction **toward the star** on the picture, the engine's own convention: x to the right, y up), `lumiere` an optional string (`#rrggbb`, the star's light); both absent or empty: the picture of the aspect's own `lumiere` (degrees) and `lumiere_couleur`, byte for byte what `VERSION_RENDU` 2 draws without them. Present, `angle` replaces the aspect's `lumiere` and `lumiere` is mixed into `lumiere_couleur` by the constant `TEINTE_LUMIERE = 0.5`; a value out of range is `ErreurRendu::Aspect`. The aspect is never changed: both are **in the hash of the sprite and of the cache file** (AD-142, after the canonical aspect), quantised to **5 degrees** by their one caller-side function `angleVersEtoile(corps, etoile)` (`frontend/src/outils/swn/galaxie/lumiere-corps.ts`, pure, tested on literal values: a body at the right of its star gets 180°, above it 270°, a moon takes its planet's star, no star gives `null`) so that a body draws at most 72 sprites. The illustration route (AD-carte-2) gains the optional query `angle` (integer, `[0, 360)`) and `lumiere` (six hex digits, no `#`): any other value is `invalide` (`champ: 'angle'` or `'lumiere'`); the guard, the silence and the cache are unchanged otherwise. The map, the panel and the dialog all pass what `angleVersEtoile` returns (the dialog the same as the map). `VERSION_RENDU` goes **1 → 2 once**, by this slice (the removal of the random ring, the new keys and the parameters change pictures). The core also gains the pure `graine_de(cle_systeme, cle_corps)` = `hash32("graine:" + cle_systeme + ":" + cle_corps)` (the `id` of AD-rendu-3 is this pair: a body has no id before its row exists). `angleVersEtoile` rounds to 5° then wraps into `[0, 360)` (358° gives 0, never 360, which the route and the core refuse).

## Rejected options

an `angle` column or aspect key (it moves with the body, never stored — AD-rendu-3); a free angle in the cache key (the cache would grow with every pixel of drag); drawing the map's sprites by another function than the route's.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
