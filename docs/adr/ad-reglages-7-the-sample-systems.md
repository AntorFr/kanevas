# AD-reglages-7 — The sample systems: three fixed inputs, redrawn by the core in the browser

## Status

In force.

## Context

Binds: P-23 (« moment fort »), AD-139.

Prevents: a preview computed on the server at each slider move, a sample that changes when the seed does.

## Decision

E-24 holds three constants (`EXEMPLES` in the component): a red dwarf (class M), a G star and a bright A star, each `(q, r, taille, lettre)` fixed, none a hexagon of the galaxy (the numbers are far from any galaxy: the sample never reads one). The browser calls `tirer_systeme(q, r, taille, lettre, version, fusionner_reglages(version, brouillon))` at each change (debounced 120 ms) and draws the result with the system map component of `-carte` in a `compact` mode (no labels, orbits and hours off, 64 px per body at most). The samples show **the effect of the fields on the structure** (counts of planets, moons, belts, comet) whatever the galaxy's seed, which is why they are not drawings of the GM's own systems; the sentence under them says so (« Systèmes d'exemple, pas de votre galaxie. »). A draft whose validation fails keeps the last valid draw and marks the field.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
