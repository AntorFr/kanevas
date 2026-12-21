# AD-ajout-5 — What a read gives

## Status

In force.

## Context

E-39 and the API must show where an element is active, and for whom.

## Decision

`GET /elements` gives, for a delivered element, `actifDans` computed by `ouEstActif`; for an added element, per universe import, `{univers: {id, nom}, visibilite}`, the universe name read under the administrator's instance right and nothing else of it (an import whose universe vanished cannot exist: cascade). `lire_skill` and the prompt list take the audience: a player gets « Introuvable. » for an `mj` import.
