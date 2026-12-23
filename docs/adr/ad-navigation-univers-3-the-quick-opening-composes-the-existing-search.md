# AD-navigation-univers-3 — The quick opening composes the existing search

Status: in force.

## Context

Decided in the framing of `kanevas-navigation-univers` (2026-12-10); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

The quick opening composes the existing search. Lines from the menu's registry (tools and functions the reader reaches: the same lines as the menu); sheets from `listerFiches({recherche})` through the existing sheets route (AD-63: one search, FTS candidates then guards, aliases included). No recents, no actions, no new route, no count of hidden sheets. The result is a list of `{tool}` or `{sheet}`; the frame decides **beside** (surface, object) or **navigate** (documents). **Proof**: a service-level test of the unchanged route with a hidden sheet; a screen test on E-44 keyboard use (`/`, arrows, Enter, Escape). *Rejected*: a command palette with actions (hors périmètre).

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
