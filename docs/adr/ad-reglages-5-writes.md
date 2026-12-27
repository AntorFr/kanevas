# AD-reglages-5 — Writes: one token, one transaction, the confirmation carried by the request

## Status

In force.

## Context

Binds: AD-edition-2, E-24 « conflict ».

Prevents: a GM applying a count he did not see, two GMs overwriting each other, a half-written tab.

## Decision

`poserReglages(db, acteur, universId, galaxieId, { version, densite?, version_generateur?, valeurs?, confirme })`: `version` is the galaxy's (AD-edition-2: the galaxy row's `version` is the token of what a drawn system was read with; every change of the draw bumps it, so a stale anchoring token is refused after a setting change — this is what `-edition` announced); `confirme: true` is **required** whenever the preview of the same proposal counts above zero, otherwise `invalide` (`champ: 'confirme'`, « Confirmez les changements. ») — the sentence of the screen is the confirmation, as for `Graine…`. One `BEGIN IMMEDIATE`: guard (`exigerEcritureGalaxie`), version, validation (`valider_reglages`, field errors raised **before** the transaction with `champ`, as `ErreurService.champ`), upsert of the `swn_reglages` row (`valeurs` canonical override, its own `version` + 1), `densite_defaut` when given, galaxy `version` + 1; a stale `version` is `conflit` (`a_change`). `valeurs: null` returns to the defaults (drops the row's override, keeps its `version_generateur`). It answers `lireReglages` as it would read now (the screen replaces its state, no second fetch). The seed is **not** here: « Graine… » keeps its own write (`modifierGraine`), which bumps the same galaxy `version`; E-24 opens its dialogue and rereads.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
