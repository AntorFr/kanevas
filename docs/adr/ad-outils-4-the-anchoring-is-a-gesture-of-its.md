# AD-outils-4 — The anchoring is a gesture of its own, and every write on a drawn system is the same anchoring

## Status

In force.

## Context

Binds: AD-141, AD-edition-1.

Prevents: two meanings of « define ».

## Decision

`swn_ancrer_systeme({ galaxie?, q, r, nom?, version_systeme })` calls `ancrer` (default name « Système (q, r) »); the other write tools on a drawn system anchor it first inside the same transaction, as the screen does (so P-24 may complete a body and anchor, or anchor and complete, with the same result). `swn_retirer({ …, cle, version_lue })` removes a body (its elements go with it, AD-elements-1), a formation or an element and answers the count of what went with it (elements of the body, hidden ones included: the actor is a GM); the principal star (rank 0) is refused with `etoile_principale`, a refusal of `swn_retirer` alone. `swn_tracer_formation` creates (`forme` `anneau`/`nuage` and `parametres` validated by the core's validator) or, with `cle` and `version_lue`, replaces a formation.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
