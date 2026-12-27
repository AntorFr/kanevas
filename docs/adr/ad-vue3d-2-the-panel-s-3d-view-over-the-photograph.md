# AD-vue3d-2 — The panel's 3D view: over the photograph, only when it is ready, and still when it is not seen

## Status

In force.

## Context

Binds: AD-vue3d-1, E-23 (System), `prefers-reduced-motion`.

Prevents: a panel blurrier than the photograph it replaces, a loop that turns for nobody.

## Decision

`PanneauCorps`'s frame (`Cadre`, 4/3) keeps the preview and the photograph as today, and puts `Vue3D` in its compact form (`compact`) over them: the canvas stays transparent until the **sharp** maps (512) and the sky are in, then fades in over 160 ms (`--duree`; none under reduced motion); the small maps (128) are loaded first but drawn only in the dialog. No WebGL2, a failure or a lost context: the photograph stays, with no message in the panel (the dialog keeps its own). While the 3D view covers the frame, the photograph's « Illustration indisponible. » is not shown; it comes back if the 3D view fails. The loop draws only while the canvas is seen — an `IntersectionObserver` (ratio 0 stops it: the panel scrolled away, closed or covered by its sheet on a phone) and `document.visibilityState` — and, under reduced motion, draws one still picture per change and never turns by itself. In the panel, a horizontal drag turns round the body (`touch-action: pan-y`: a vertical swipe still scrolls the panel), the arrows turn when the canvas has the focus; no wheel, no pinch, no buttons: coming closer is the dialog's (« Voir en 3D », kept). The canvas is `role="img"`, « Vue 3D de <nom>, <type> », and the frame keeps `aria-label` « Illustration de <nom>, <type> » for the photograph under it.

## Consequences

The rule is written in the page of the system map (`docs/systemes/carte-spatiale/systeme.md`, E-23) that cites this decision.
