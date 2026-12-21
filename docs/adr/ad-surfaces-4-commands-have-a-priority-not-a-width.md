# AD-surfaces-4 — Commands have a priority, not a width threshold

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-surfaces` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

Commands have a priority, not a width threshold. A tool declares each command primary or secondary; secondary ones are always entries of the « Commandes » menu (`Menu`, existing); below 760 px every command (mode control first, the Mode toggle last) moves into that menu and only the assistant stays beside it. No 1100 px rule (AD-navigation-univers-7). **Proof**: a screen test at 390 px: one « Commandes » button and the assistant, the mode control inside the menu.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
