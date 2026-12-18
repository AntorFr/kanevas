# AD-edition-2 — The token of what the reader saw: `version` everywhere, a drawn body is version 1

## Status

In force.

## Context

Binds: E-23 « conflict », `a_change`.

Prevents: freezing a draw different from the one the GM looked at (the seed or the settings moved meanwhile), two GMs overwriting each other.

## Decision

`lireInterieur` (of `-systeme`) gains, for a GM outside Player mode and for no one else, `peutEcrire: true`, `version` on each body and zone (a drawn one reads `1`, which is what anchoring writes; each write of a body moves its `version` up, so a second write re-reads it first) and `versionSysteme` (the row's `version` for a defined system; for a drawn one the `version` of the galaxy row, which a seed or settings change moves — `-reglages` keeps it so when it adds `swn_reglages`). Every write sends the `version` of what it touches and `versionSysteme` (always required, drawn or defined: the write is refused `invalide`, « Version du système requise. », without it; the token of a defined system is its row's `version`); a write on a drawn system whose `versionSysteme` differs from the current galaxy `version`, or on a body whose `version` differs, or on a body that now exists under another state, answers `conflit` with `detail: 'a_change'` (« Cet astre a changé depuis que vous l'avez ouvert. ») and writes nothing — not even the anchoring. Two GMs anchoring the same drawn system by two different gestures: the second finds a row, compares the body's `version` (now 2 after the first's write) and gets `a_change`. A Player's answer carries no `version`, no `peutEcrire`.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
