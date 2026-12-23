# AD-vue3d-1 — One WebGL context per page, lent to the view that shows it

## Status

In force.

## Context

Binds: AD-carte-1 (amended by `carte-allure`, the 3D view), E-23 (System).

Prevents: a context per click (browsers keep about sixteen, and each sharp set of maps holds some 25 MB of the GPU's memory until the collector frees it: a few quick clicks on bodies end in « context lost »), a panel and a dialog that draw the same body twice.

## Decision

`frontend/src/outils/swn/galaxie/contexte-3d.ts` holds, for the page, **one** `<canvas>` and **one** `Rendu3D` (`vue-3d-gl.ts`), made at the first need. `Vue3D` borrows it (`emprunter(hote, surRetrait) → { toile, rendu, rendre }`): the canvas is moved into the borrower's frame; a second borrower takes it from the first, whose `surRetrait` is called (the panel then shows its photograph again); `rendre` gives it back, and the panel takes it again when the dialog closes. Changing body reuses it — `PanneauCorps` is remounted per body (`key`), the context is not: the new body's maps replace the old ones (`chargerCartes`, `chargerLunes`). The system page (`Systeme.tsx`) destroys it when it unmounts (`detruire`: textures, programs, then `WEBGL_lose_context`). A lost context (`webglcontextlost`) is dropped: the next borrow makes a new one.

## Rejected options

a context per `Vue3D` (the leak above); an unkeyed `PanneauCorps` (its forms and states are per body, `Systeme.tsx`).

## Consequences

The rule is written in the page of the system map (`docs/systemes/carte-spatiale/systeme.md`, E-23) that cites this decision.
