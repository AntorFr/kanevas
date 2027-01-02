# AD-temoin-1 — In the socle, a common file takes the tests it is the subject of and one witness per screen

## Status

In force. Decided by Monsieur on 2027-01-01: he accepts that a few screen regressions of a task show only at the end of the epic.

## Context

A file of the frame is reached by no page, so it touched every screen; a shared file of the interface library is reached by nearly every page. Between 2026-12-03 and 2027-01-01, about 260 h of screen tests were played because such a file had moved; of 453 runs of 250 screen tests or more, 422 showed no red screen caused by the task, and in 7 runs a far screen was the only one to see the regression. The `fiche` and `commande` levels play those screens anyway before `main`.

## Decision

For the level `socle` only, `scripts/niveaux-tests.mjs` chooses the screen tests touched file by touched file, and adds up the choices.

A touched file is **common** when the three hold:

1. its path is in the frame (`frontend/src/Cadre.tsx`, `frontend/src/cadre.css`, `frontend/src/cadre/**`) or in the interface library (`frontend/src/ui/**`), `*.test.ts` excluded;
2. the screens it touches by the existing rules (AD-niveau-2 and 3, AD-ecrans-ui-3 to 5) choose, for this file alone, at least 80 % of the screen tests of the repository;
3. that reading was not in doubt: a reader of AD-ecrans-ui-3 to 5 that had both versions of the file and could not bound the change is a doubt. A new file has no base version: the graph places it, it is not a doubt. A frame file is placed by its path, a file of `ui/` that the frame imports by that import (no page reaches the frame, so the screen graph places neither); any other path that no rule places is not common.

A common file chooses, among the screen tests the existing rules choose for it: those that declare it as their subject, and those that are a witness of a screen it touches (AD-temoin-2). A touched screen that has tests and no witness keeps all its tests.

Every other touched file chooses as before. A changed screen test is always in the socle. A deleted file that is neither documentation nor a test, hence each side of a rename, still puts every test in it (AD-socle-6).

The levels `ecrans` and `fiche`, and `ecrans_liste`, do not change: they keep every screen test of the touched screens.

## Rejected options

- Every file of `ui/` reduced, whatever it reaches: a component of one page would stop playing the tests of this page.
- A list of common files: it drifts; the share is read from the graph at each run.
- Counting other widely reached files (`api.ts`, `Barre.tsx`, `App.tsx`, `registre.ts`, `menu.ts`, `cadre-contexte.tsx`, `ecrans/ecrans.css`) as common: outside Monsieur's decision, they keep every screen they touch.
- Reducing a reading in doubt too: outside the decision. It is a frequent case of `ui.css` (a changed class whose name a server source also holds, a moved rule), which therefore still plays every screen.

## Consequences

With no deleted file, the screen tests of the socle are a subset of those of `--liste ecrans`, equal when no common file is touched; a deleted file adds every screen test (AD-socle-6), which `--liste ecrans` may not choose. A regression of a far screen caused by a common file can be seen first at the `fiche` level of a feature, or at the end of the epic.
