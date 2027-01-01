# AD-surfaces-3 — A tool's modes are a shared constant its screens declare, and switching carries the visible rectangle

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-surfaces` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

A tool's modes are a shared constant its screens declare, and switching carries the visible rectangle. `Ecran.modes?: ModeOutil[]` (and `OutilClient.modes`), `ModeOutil = {cle, libelle, icone, chemin, role?: 'mj', horsModeJoueur?: boolean}`; the battle map's E-28 and E-29 declare the same `MODES_BATTLEMAP` (`frontend/src/outils/battlemap/modes.ts`: `preparer` `role: 'mj'`, `horsModeJoueur: true`; `jouer`). `cadre/modes.ts` filters them for the reader (role from the universe read, Player mode) and the frame draws `ControleModes` (a wrapper of the existing `ChoixSegmente`, not a second segmented component) only for two or more. Switching is `basculerMode(mode)`: awaits the screen's `useAvantBascule(fn)` hook if one is registered (E-28: `enr.vider()`, then the check that E-29 can be opened, AD-surfaces-9, then `enr.vider()` again), then `navigate(chemin, {replace: true, state: {vue: rect}})`, where `rect` comes from `useVueSurface(() => rect)` registered by the canvas (`{x, y, largeur, hauteur}` in cells). The arriving canvas reads `location.state.vue` (react-router keeps it at `history.state.usr.vue`) once at mount and fits that rectangle (`CanevasJeu` already does with `suivre`; `CanevasCarte` gains `vueInitiale` and a `PoigneeVue {rect()}`). This is the first form of AD-navigation-univers-5's view state (`cadre/etat-de-vue.ts`, field `vue` only); slice 4 adds the selection, the panels, `ouvrirFiche` and the `sessionStorage` copy on the same field. **Proof**: tests of `cadre/modes.ts` per role (GM two, GM in Player mode one, player one, E-11 none); a screen test: « Jouer » replaces the entry (history length unchanged, back leaves the map) and the rectangle shown is the same within one cell.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
