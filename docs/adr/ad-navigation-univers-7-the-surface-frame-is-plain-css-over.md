# AD-navigation-univers-7 — The surface frame is plain CSS over the whole viewport

Status: in force.

## Context

Decided in the framing of `kanevas-navigation-univers` (2026-12-10); the screens it governs are in `docs/systemes/socle/navigation.md`.

## Decision

The surface frame is plain CSS over the whole viewport. : `position: fixed; inset: 0` (`100dvh`), the surface under, the pill and the commands as absolutely positioned layers with `env(safe-area-inset-*)`, the tool's panels in the same layer stack (`--ombre-flottant`); keyboard order: pill, commands, panels, surface. The `main.principal` box (1000 px) is not used there. Breakpoints stay the charter's (760 px, 480 px): **no new one** — the 1100 px threshold the mockups use for the iPad's 44 px targets is not taken up (Monsieur's note of 2026-12-11; decided by the mandatary): 44 px targets come from `@media (pointer: coarse)`, which follows the device, not the width (an iPad in landscape is 1180 px or more wide, a desktop window may be narrow). **Proof**: screen captures (dark, light; 1280, 834 and 390 px) and a test that nothing but the pill, the commands, the panels, the banners and the sounds' player bar is drawn over the surface.

## Rejected options

None beyond those the epic rejects as a whole (see `docs/systemes/socle/navigation.md`).

## Consequences

See `docs/systemes/socle/navigation.md` for the screens and `docs/charte.md` for the components that apply it.
