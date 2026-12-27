# AD-systeme-2 — One flat answer from the core, mapped one to one onto the rows

## Status

In force.

## Context

Binds: AD-141, `donnees.md` (`swn_astres`, `swn_formations`).

Prevents: a drawn system and a defined one having two shapes, which `-edition`'s anchoring would then have to convert.

## Decision

`tirer_systeme(q, r, taille, lettre, version) → JSON { astres: [...], formations: [...], transition }`. `astres`: `{ cle, genre (etoile/planete/lune/comete), parent_cle (lune only), etoile_rang, type, nom: null, orbite, heure, taille, aspect }`, `cle` being the source's id (`"q,r.etoile-0"`, `"q,r.0-1"`, `"q,r.0-1-1"`, `"q,r.comete"`), so that anchoring writes the very same keys; the star `type` is `classeAstre` (`naine_rouge`…), a planet's is `TYPE_DE[sorte]`, a moon's its own; `aspect` carries what the source computes beyond the place and is not a column (planet: `nature`; comet: `perihelie`, `sens`, `couleur`, `gaz`, `poussiere`, `longueur`, `ouverture`, `tete`, `courbure`, `force_gaz`, `force_poussiere`; companion star: `serree`). `formations`: `{ cle, forme: anneau|nuage, nom: null, parametres, etoile_rang }` (ring: `de`, `a`, `rochers`, `materiaux`; cloud: `orbite`, `heure`, `rochers`, `brume`, `materiaux`, `centres`). `transition` is the source's `r2(bord + .7)`. The core also exposes `transition_defaut(astres, formations)` (the same `bord + .7` over stored rows) for a defined system whose `transition` is null. `taille` (> 0) is the source's `rayon`. A moon has an hour around its planet and `orbite` null (the draw gives it no orbit of its own; the column is nullable for it); orbit-and-hour to plane (`orbite_heure_vers_plan`: `x = o·sin(h/6·π)`, `y = −o·cos(h/6·π)`, 12 at the top, 3 at the right) and back are core functions (AD-143), proven on the fixtures' cloud centres. The types declared by `-etoiles` for the interior are reshaped to this answer by this slice (nothing consumes them before it).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
