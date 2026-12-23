# AD-ouverture-6 — The phone keeps the field above the keyboard by the top

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-ouverture-rapide` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

The phone keeps the field above the keyboard by the top. Below 760 px E-44 is fixed at the top, full width, with `env(safe-area-inset-top)`; the list's height follows `window.visualViewport.height` (a `resize` listener while open), so the keyboard only shortens the list. No new breakpoint (760 px, AD-navigation-univers-7), 44 px lines under `pointer: coarse` and below 760 px. **Proof**: screen captures at 390 px, dark and light, and criterion 9.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
