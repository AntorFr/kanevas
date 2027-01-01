# AD-ouverture-4 — One E-44, mounted by the frame of a universe, opened by one state

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-ouverture-rapide` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

One E-44, mounted by the frame of a universe, opened by one state. `cadre/OuvertureRapide.tsx` (the frame's mount: the lines, `chercherFiches`, `ouvrir`) renders the design system's *Quick opening* (`ui/ouverture-rapide.tsx`, which knows no route and no address: docs/charte.md) and is mounted once by the universe frame (beside `MenuUnivers`, AD-menu-4), never by a screen; `useOuverture()` (a context of `cadre/`) gives `ouvrirPalette()` to the bar's search button (the line `recherche`, which no longer navigates to E-17) and to the `/` shortcut: `useRaccourciRecherche` keeps its guards (`saisieEnCours`, modifiers, a universe, E-30 excluded by its nature) and opens E-44 instead of navigating. **Prevents**: a second `/` listener; a screen mounting its own palette. **Proof**: screen test (criteria 1, 3, 9 of E-44); a source-scan test that `keydown` for `/` is listened to in one file.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
