# AD-atlas-format-1 — The core owns the keys, the format only carries them

## Status

In force.

## Context

Binds: AD-rendu-8, AD-atlas-2, AD-atlas-3, AD-edition-1.

Prevents: a bound copied in TypeScript, a key the import accepts and the core refuses, an old atlas that changes.

## Decision

the list of fields is `docs/systemes/carte-spatiale.md`'s « Atlas format » table. (1) The core (`rust/modules/coeur/src/edition/`) gains: the moon's types (the planet's list), the key `disparue` of a star's `aspect` (boolean, a star only: refused with its key on any other type), and the `voile` and `lentille` keys of a cloud's `parametres` (`valider_formation`), each with its bound and a test; the Wasm build exposes nothing new (the existing `valider_*`). (2) `src/services/swn/atlas.ts` reads `etoile` of `zones[]` and `points[]` with the function `corps[]` already uses (`etoileDe`), reads `etat` on `etoiles[]` only, turns it into `aspect.disparue` **before** `valider_aspect`, and passes `voile` of the system to the existing writer (`ecriture-systeme.ts`); no new writer, so the source-scan tests stay green. (3) The comparison of an existing row to the normalised item includes the new fields (a replay is « inchangée »; a field changed in the file on a row the GM did not touch is an update; on a row the GM changed it is `hors_synchro`). (4) The drawing reads only the answer of `lireInterieur` (no second read): `etoile_rang` of a body and of a formation, `heure` of a moon, `aspect.disparue`; the geometry is pure and tested without a canvas (AD-rendu-1).

## Rejected options

an `etat` on any body (the core has no vanished planet); a counter per new key in the report (the natures already count them).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
