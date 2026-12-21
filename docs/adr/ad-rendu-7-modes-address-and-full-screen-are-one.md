# AD-rendu-7 — Modes, address and full screen are one small state, read from the address

## Status

In force.

## Context

Binds: B-120, B-121, P-29, AD-15, the role guard.

Prevents: a mode that a link makes more powerful than the role, a full screen that leaves the page in a broken state.

## Decision

`frontend/src/outils/swn/galaxie/mode.ts`, pure: `modesDe(role, modeJoueur)` → `['consulter','voyage']` for a Player and for a GM in Player mode, plus `'edition'` for a GM outside it; `modeDeLAdresse(search, modes)` returns the mode asked **if the role offers it, else `consulter`** (a Player's `?mode=edition` opens Consult: the server never reads the mode, every write keeps its own guard, AD-edition-1). The controls leave the page header and float in a component `CommandesCarte` over both maps; the existing write dialogs and their refusals are mounted unchanged by the `edition` mode. The system's body address is `/univers/:id/outils/swn/galaxie/:gid/interieur/<q>/<r>/astre/<cle>` (the system's own address, `…/interieur/<q>/<r>`, followed by `/astre/<cle>`; `kanevas-carte-rendu-liens-profonds` corrected the first wording, which named a `…/systeme/…` path that no screen has; the body's `cle`, as `…/interieur/:q/:r/astres/:cle/illustration` already names it; never the numeric id): the screen reads the rest of its own path (no router edited, AD-16); a body the reader may not read, like an unknown one, gives « Page introuvable. » (the same `introuvable` of `lireInterieur`, which reads the system under its guard — the body has no secret of its own). Full screen is the Fullscreen API on the map container; where the browser refuses it (iPhone) the container takes the viewport by layout (`position: fixed`, safe-area insets), same controls; Escape and the button leave it and restore the page's scroll. The travel mode composes the existing trip calculation of `kanevas-carte-spatiale` (the engine, `portee_saut` as today); **it adds no rule** (the reference's other jump rule is not taken). *Decided by Monsieur, `docs/systemes/carte-spatiale.md`)*: the jump rule is Kanevas's (5 + 5 × engine) and the modes are the three above.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
