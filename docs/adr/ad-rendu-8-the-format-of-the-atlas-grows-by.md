# AD-rendu-8 — The format of the atlas grows by optional fields only; the report grows with it

## Status

In force.

## Context

Binds: B-122, AD-atlas-2, AD-atlas-3, AD-104.

Prevents: a replay of an old atlas that changes, a field half accepted.

## Decision

`lunes[].type` takes every type of the core; the star a formation or a point turns round: the columns `swn_formations.etoile_rang` (a zone) and `swn_astres.etoile_rang` (a point, a comet) exist, but AD-atlas-2 gives the field `etoile` (a star's `cle`, default the main one) to `corps[]` only: the slice **adds** optional `zones[].etoile` and `points[].etoile` to the format, each mapped to its own existing column (no migration), and makes the screen **draw** the planets of a companion around it (B-115); `corps[].lunes[].heure` is the existing hour column; `voile` is a column of AD-rendu-2 (`affichage_defaut` belongs to the galaxy's zones, not to the atlas); `zones[].voile` and `zones[].lentille` go into the formation's `parametres` and `etoiles[].etat: "disparue"` (the format's stars; **amended by AD-atlas-format-1**: the first wording said `corps[].etat`, but `corps[]` holds planets only and the core has no vanished planet) into the star's `aspect` (no column); `classe`, `taille` and `couleur` of a defined system are optional, the former names and sizes staying accepted as aliases. Every addition is optional and an atlas of the former format is **byte-identical in its report and its rows** (a test replays one); refusals keep AD-atlas-3 (all or nothing, the path of each refusal), and a star `cle` that is not the system's is `invalide` with its path. The comparison of an imported world with the reference's **needs the producer's conversion to be up to date** (the epic's « Hors »): the recette says so if it is not.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
