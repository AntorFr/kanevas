# AD-systeme-3 — `lireInterieur` is the one read of an interior; the hexagon is the address

## Status

In force.

## Context

Binds: AD-141, AD-150, the sheet-less map.

Prevents: a hidden system found by guessing, a drawn star found where the generator has none.

## Decision

`src/services/swn/interieur.ts`, `lireInterieur(db, acteur, universId, galaxieId, q, r)`. The name differs from the existing `lireSysteme` of `lecture-carte.ts` (the E-21 panel), which stays; the epic's `lireSysteme` of AD-141 is this function. Order: (1) role and mode as every read of the tool (no role, unknown galaxy → `introuvable`); (2) a `swn_systemes` row at `(q, r)`: **defined** — secret and not a GM outside Player mode → `introuvable`; else its `swn_astres` and `swn_formations`, name from the row; (3) no row: the tirage of the block (`tirage-etoiles.ts`, the same exclusions) must hold a star at `(q, r)`, else `introuvable`; then the core draws the interior (`taille` and `lettre` from the star): **drawn**, name null (« Système sans nom (q, r) » is the screen's). A drawn system is never secret (hiding anchors it, B-97). The answer: `{ q, r, nom, etat: 'tire'|'defini', transition, astres, formations, version_generateur }`, ordered as E-23 reads them (the screen's text decides): the star, its companions, then each planet by orbit with its moons right after, then the comets and anomalies by increasing orbit; the zones by increasing orbit, a nebula after the rings; **no `fiche_id`, no count of anything hidden, no `secret` key** (`-liens` adds the readable link, `-masquer` the GM's flag). The GM and the Player get the same bodies (AD-150): there is no per-body guard. The ids of rows are not sent, `cle` is the identity.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
