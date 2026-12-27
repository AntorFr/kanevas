# AD-aspects-socle-2 — The core sorts an aspect into what it draws and what it does not know; the import keeps the first, reports the second

## Status

In force.

## Context

Binds: B-114, AD-rendu-3, AD-atlas-3, AD-131.

Prevents: a body refused for a key the producer's catalogue has and the core has not (yet), a key lost without a trace, a second list of keys in the import.

## Decision

the core gains `trier_aspect(type, json) → {garde, inconnues}` (module `edition`, beside `valider_aspect`, which stays strict and is what the screens call): `garde` is the aspect with every unknown key removed, **at any depth** (inside `anneau` and `tache` too), and `inconnues` the list of their paths (`aspect.cle`, `aspect.anneau.cle`), in key order; **a known key with a bad value is still a refusal**, as today (the validator's bound and its path), a type unknown to the core too. `assurerCorps` of the atlas import (`src/services/swn/atlas.ts`) calls it, then `valider_aspect` on `garde`; each unknown path is added to the report as `{chemin: "corps[2].aspect.anneau.cle", cle}` under **`non_rendu`**, at most 1,000 kept and the rest only counted (`non_rendu_total`) — like `refus`; **both fields exist only when there is at least one** so that the report of an atlas of the former format has the same bytes; replay: a body whose normalised `garde` equals its row is « inchangée » whatever its unknown keys (they are in no row), so a replay gives the same counters and the same `non_rendu`; the comparison **normalises `graine`** (absent equals `graine_de`), so a row older than the slice stays « inchangée » and is not rewritten. The same function serves the stars, bodies, moons and points (the aspect of each). The import writes `graine = graine_de(cle_systeme, cle_corps)` into the stored aspect **at the creation of the row, when the body has none**, and never touches one that is posed (AD-atlas-3); a body read without `graine` (a row older than this slice, a body made on a screen) is drawn with the same value, filled in by `lireInterieur` at the read (not stored), so one body draws one way for every reader. `anneau` absent means **no ring** for every family: the engine's draw of a ring for a quarter of gas giants is removed (the other draws of the seed do not move, the engine already draws the ring's numbers in every case).

## Rejected options

refusing the body (AD-rendu-3 says imported, never refused); storing the unknown keys in the aspect (the core accepts its own keys only, AD-131); a client-side filter.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
