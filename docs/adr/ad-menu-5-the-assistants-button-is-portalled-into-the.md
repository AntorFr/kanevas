# AD-menu-5 — The assistant's button is portalled into the slot it finds

Status: in force.

## Context

Decided in the design of `kanevas-navigation-univers-menu` (2026-12-11); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

The assistant's button is portalled into the slot it finds. The assistant's root (`ecrans/assistant.tsx`, still its only mount, E-12) watches the document for `#assistant-bouton` (a `MutationObserver` on `body`, `childList`, `subtree`) and portals its button into the slot while it exists; no slot (broadcast, outside a universe): no button. The panel keeps its own root and position (380 px on the right, full screen below 760 px). **Proof**: screen test: on a sheet and on the « Cartes » gallery the button is the last focusable control of the bar, and it opens the panel.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
