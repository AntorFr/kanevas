# AD-navigation-univers-8 — The assistant's button goes into a slot of the frame

Status: in force.

## Context

Decided in the framing of `kanevas-navigation-univers` (2026-12-10); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

The assistant's button goes into a slot of the frame. Each frame exposes a DOM slot (`#assistant-bouton`: last of the bar, last of the commands, in the phone's menu); the assistant's own React root (`ecrans/assistant.tsx`, E-12) portals its button there and keeps its panel. No slot (broadcast, outside a universe): no button, as now. **Prevents**: editing the shell to host the assistant. **Proof**: screen: the button is the last control of each frame and the panel opens over a surface's panels.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
