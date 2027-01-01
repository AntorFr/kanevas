# AD-navigation-univers-6 — Prepare / play is a tool's declaration

Status: in force.

## Context

Decided in the framing of `kanevas-navigation-univers` (2026-12-10); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

Prepare / play is a tool's declaration. A tool declares `modes: [{cle, libelle, chemin, role?}]`; the surface frame draws one segmented control from it among the commands (two modes; the galaxy's « Explorer » keeps `kanevas-carte-rendu`'s « Voyage » as a toggle of its own commands, not a third mode of the frame — option chosen by Monsieur on 2026-12-11; `?mode=` keeps `consulter`, `voyage`, `edition`; the slice that moves carte-rendu's segmented selector from the top left of the map to the commands says in its plan how it joins `kanevas-carte-rendu-modes`). Switching is a navigation that **replaces** the entry and carries the view's state (AD-5). A mode a role does not have is absent. The maps of E-11 declare no modes (their GM / Player toggle is the role's view, B-169). This epic adds no value to `?mode=`: the galaxy's are `kanevas-carte-rendu-modes`'s, which decides how they sit beside `?mode=joueur`; any other tool's modes are two paths. **Proof**: tests per tool (battle map, galaxy): GM sees two modes, a player one; E-11 has no mode control.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
