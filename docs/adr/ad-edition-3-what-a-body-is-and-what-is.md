# AD-edition-3 — What a body is, and what is refused

## Status

In force.

## Context

Binds: `donnees.md` (`swn_astres`, `swn_formations` and their `CHECK`s), AD-143, AD-150.

Prevents: a body the core cannot draw, an unbounded JSON, a moon with no planet.

## Decision

a body is added with `genre` among `planete`, `lune`, `comete` (a star is neither added nor removed by this slice — the main star defines the system, a companion is the generator's; a star is edited like any body); a planet or a comet names its star by `etoile_rang` (default 0, must exist, else `astre_inconnu`); a moon names its planet by `parent_cle` (`astre_inconnu` if it is not a planet of this system). Fields, all validated before the transaction (`ErreurService.champ`): `nom` (null or 1 to 80, trimmed; an empty string means null), `description` (null or ≤ 2 000, plain text), `type` (a type of the aspects catalogue of the core for this `genre`: the core's `types_astre(genre)`), `taille` (> 0, ≤ 100), `orbite` (real ≥ 0 and ≤ 1 000, else `orbite_invalide`), `heure` (real in [0, 12), else `orbite_invalide`; 12 is refused, not wrapped), `aspect` (JSON ≤ 4 KiB, checked by the core's `valider_aspect(type, json)` — also the place of the body's « graine » : a key of the aspect, redrawing the surface). A new body takes `aspect` = the core's default of its type and `taille` = the default of its genre unless given. A zone: `forme` (`anneau`/`nuage`), `nom`, `description`, `parametres` (JSON ≤ 8 KiB, `valider_formation(forme, json)`: ring `de` < `a` ≥ 0 and arc; cloud centres inside the extent). Unknown `cle` → `astre_inconnu` (`introuvable`, whether body or zone). The first star of rank 0 cannot be removed (`refuse`, `detail: 'etoile_principale'`), nor can a companion star (`refuse`, `detail: 'etoile_compagne'`); removing a planet removes its moons (CASCADE); the dialog counts them before writing, from the interior the screen already holds (the GM reads every body), and the service returns the number it removed, which the toast and the tests check against the dialog's. Moving a planet moves its moons with it (their orbit and hour are around it, nothing to rewrite). Two bodies on the same place are allowed (nothing is refused). `taille`, `type` or `aspect` of a star: allowed within the same bounds. `retirerAstre` leaves no hole: `cle`s are never reused.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
