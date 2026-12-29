# AD-ouverture-3 — A choice is {outil} or {fiche}, opened by the frame

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-ouverture-rapide` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

A choice is `{outil}` or `{fiche}`, opened by the frame. `type Choix = { nature: 'ligne'; ligne: Ligne } \| { nature: 'fiche'; id: number } \| { nature: 'recherche'; saisie: string }`. E-44 never navigates itself: it calls `ouvrir(choix)` given by the frame that mounts it. The documents frame's `ouvrir` navigates (a line: its link; a sheet: `/univers/<u>/fiche/<id>`; the full search: `/univers/<u>/recherche?q=…`; `mode=joueur` kept for every line of the `outils-univers` block — Cartes and Base included, which the menu opens without it — and for a sheet and the full search, E-17 and E-9 keeping it too). Slice 4 gives the surface frame its own `ouvrir` (a sheet beside, in E-43) without touching E-44. **Proof**: unit test of the documents frame's `ouvrir` for the three natures, in GM and Player mode.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
