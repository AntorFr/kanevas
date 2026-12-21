# AD-edition-5 — Routes and refusal codes

## Status

In force.

## Context

Binds: AD-systeme-4, the tool's scope.

## Decision

under `…/galaxies/:gid/interieur/:q/:r` in the same guarded scope (`garde('swn/galaxie')`): `POST /ancrage` (`{nom?, versionSysteme}`), `POST /astres`, `PATCH /astres/:cle`, `DELETE /astres/:cle`, `POST /zones`, `PATCH /zones/:cle`, `DELETE /zones/:cle`, `PUT /transition` (`{transition: number ≥ 0 ≤ 1 000 | null, versionSysteme}`; null returns to the core's default). A non-integer `q` / `r` is `introuvable`. Codes in `ErreurService.detail` (the route sends `code`): `orbite_invalide` (invalide), `astre_inconnu` (introuvable), `a_change` (conflit), `etoile_principale` and `etoile_compagne` (refuse), and `invalide` with `champ` for the other fields. Every write answers the system as `lireInterieur` would now (the screen replaces its state by it, no second fetch), with `etat: 'defini'`. A DELETE takes `version` in the query. No route reads `Authorization` (the cookie only, AD-103's scope is not involved).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
