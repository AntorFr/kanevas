# AD-modes-1 — One pure module decides the modes; the address wins over the memory, the role wins over both

## Status

In force.

## Context

Binds: B-121, AD-rendu-7, AD-edition-1.

Prevents: a link or a stale memory that opens a mode the role does not offer, a Player-mode toggle that reloads the page, a mode kept in a datum of the game.

## Decision

`frontend/src/outils/swn/galaxie/mode.ts` is pure and exports `type Mode = 'consulter' | 'voyage' | 'edition'`, `modesDe(role, modeJoueur)` (AD-rendu-7), `modeDeLAdresse(search, modes)` (the value of `?mode=`; an absent, unknown or not offered value gives `'consulter'`) and `modeInitial(search, memorise, modes)`: **address present → `modeDeLAdresse`; address absent → the remembered mode if the role offers it; else `'consulter'`**. `consulter` is never written in the address (`?mode=voyage`, `?mode=edition`; the other parameters of the address are kept). `frontend/src/outils/swn/galaxie/memoire.ts` is pure too: `lireMemoire(texte | null)` returns `{ mode, noms, orbites, heures, zones }` and **always** a valid value (an unreadable, partial or unknown-valued text gives the defaults: `consulter`, names on, orbits on, hours on, zones `defaut`); `ecrireMemoire(état)` returns the text. One key `kanevas.carte` in `localStorage` (by browser, not by universe, never sent to the server); a storage that throws (private mode) leaves the choice for the page only, silently. The hook `useMode` (same folder) is the only reader of the address and of the storage for these choices: it changes the mode with `history.replaceState` (no entry added, no reload), stores it, and **recomputes `modesDe` when the Player mode toggles**: a mode no longer offered becomes `consulter`, the address follows, and the maps (mounted above the mode, never keyed by it) keep their zoom and position. A gesture in progress (place, route, zone, drag) is abandoned when the mode changes; the mode switch is not reachable while a dialogue is open (the dialogue is modal).

## Rejected options

the mode in the session or on the server (the server never reads it, AD-rendu-7); one key per choice (a half-written memory); the universe in the key (a browser's habit follows the person, not the universe).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
