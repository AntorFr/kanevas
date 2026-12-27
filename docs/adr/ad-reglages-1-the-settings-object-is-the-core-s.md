# AD-reglages-1 — The settings object is the core's; the service stores an override and never completes it

## Status

In force.

## Context

Binds: AD-147, `swn_reglages`.

Prevents: a second copy of the defaults (in a table, in a form, in a test), a bound known to the form and not to the draw.

## Decision

the core gains the module `reglages` (a module of the one crate, AD-etoiles-3): `reglages_defaut(version) → JSON`, the complete object of that version of the generator (Éneria's `FREQ`, `PLAGES`, `TOTAL`, `LUNES`, `COMPAGNES` as `-systeme` ported them; the first task reads the keys the port already takes, so that the object is exactly the inputs of `tirer_systeme` and nothing else); `valider_reglages(version, surcharge_json) → { ok: true, canonique } | { ok: false, champ, borne, message }` (an unknown key, a value out of its bound, a minimum above its maximum, a JSON over 8 KiB are errors, never a panic); `fusionner_reglages(version, surcharge_json) → JSON` (the complete object, defaults under the override); `tirer_systeme` takes that complete object. The shape of `valeurs`: `{ frequences: { comete, zone, nebuleuse }, par_classe: { <classe du tirage: naine_rouge, orange, jaune, jaune_vert, blanche, naine_blanche, geante_rouge, geante_bleue>: { planetes: [min, max], lunes: [min, max], ceintures: [min, max], total: [min, max] } } }` (the draw's own classes, not the six letters of the screen: one letter holds two classes, M the red dwarf and the red giant, so the screen's table shows the eight keys) (a frequency is a real in [0, 1], « Entre 0 et 1. »; a range is two integers, planets 0–12, moons per planet 0–8, belts 0–2, the draw knowing two, total 0–16, « Entre 0 et {N}. », or « Le minimum dépasse le maximum. »; the first task checks that every default sits inside these bounds and raises a bound to the next round number, saying so in its commit, if one does not). `swn_reglages.valeurs` holds **only the keys the GM moved** (a key equal to its default is dropped on write: « Revenir au défaut » of a field deletes the key); absent row, or `{}`, is « Valeurs par défaut ».

## Rejected options

storing the complete object (a later default would never reach a galaxy that merely opened the screen); validating in TypeScript (the bounds would live twice).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
