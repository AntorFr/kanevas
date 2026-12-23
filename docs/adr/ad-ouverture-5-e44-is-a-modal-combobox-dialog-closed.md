# AD-ouverture-5 — E-44 is a modal combobox dialog, closed on a choice, reopened empty

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-ouverture-rapide` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

E-44 is a modal combobox dialog, closed on a choice, reopened empty. `role="dialog"`, `aria-modal`, focus trapped and returned to the opener; the field a `combobox` with `aria-activedescendant`, the list a `listbox` of `group`s; nothing of the words or the list survives the closing (B-160: no recents, no memory; nothing written to storage). The active line resets to the first on each keystroke. Order: Outils, Fonctions, Fiches, the full-search line — the lines filtered locally come first so that an answer arriving late never moves what Enter would open. **Proof**: screen test of the keyboard (criteria 3 and 6); a unit test of the active line's moves (wrap, across groups, reset). *Rejected*: the sheets first, as the epic's surface mockup draws them (`nav-surface.html`): a late answer would push the active line under the finger or the Enter key.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
