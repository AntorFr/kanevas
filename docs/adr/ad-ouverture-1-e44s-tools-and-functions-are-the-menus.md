# AD-ouverture-1 — E-44's tools and functions are the menu's lines, filtered

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-ouverture-rapide` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

E-44's tools and functions are the menu's lines, filtered. `frontend/src/cadre/ouverture.ts` (pure) exports `lignesOuverture(lignes)` (a `{gauche, droite}` pair of lists): from the lines `lignesMenu` returns (AD-menu-3: same role, mode, tool entries, registry), it keeps the tool blocks (`outils-univers`, `outils-systeme`) as « Outils » and, as « Fonctions », the lines of the blocks `univers` and `instance` and the account's « Mes jetons d'API » and « Mes univers » — the lines that **lead to an address**; it drops the theme, « Se déconnecter », the « Changer d'univers » disclosure and the line `recherche`. `filtrer(lignes, saisie)` matches on the name, case and accents ignored (`normalize('NFD')`, combining marks removed, `toLocaleLowerCase('fr')`), a substring. **Prevents**: a second list of tools or functions, a second visibility rule (B-158: what the menu hides, E-44 hides). **Proof**: unit tests per role on a fixed world (GM, GM in Player mode, player, admin member): `lignesOuverture` ⊆ `lignesMenu`, no « Membres » for a player, no tool hidden from players, accent and case folding. *Rejected*: matching on the sentence too (the slice promises tools by name; a sentence match lists tools the reader did not name).

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
