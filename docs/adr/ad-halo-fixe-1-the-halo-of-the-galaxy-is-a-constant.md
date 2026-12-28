# AD-halo-fixe-1 — The halo of the galaxy is a constant of two rings, never a setting

## Status

In force.

## Context

Binds: AD-fond-1, E-21 (`kanevas-carte-halo-fixe`, Monsieur 2026-12-17: the setting was little used and crowded the controls).

Prevents: a control that comes back in one mode or at one width; a value kept by a browser that still draws three or twenty rings.

## Decision

`HALO = 2` in `frontend/src/outils/swn/galaxie/ciel-galaxie.ts` is the only number of rings; `CarteHex` (`Carte.tsx`) takes no `halo` prop and passes `HALO` to `cellules`, and the margin of its zone window is `HALO + 1` (no `HALO_MAX`); `OutilsConsulter` (`CommandesModes.tsx`) has no halo group and `galaxie.css` no `.gx-halo-reglage` rule, so the Consult tools close up at every width; no file of `frontend/src` names `kanevas.carte.halo` — a value a browser kept there is left in place and never read (removing it would be a write for nothing). The shape of the halo (its rings, the alpha `0,16 − 0,03 d` of ring d) and the zones are unchanged.

## Rejected options

keeping the control with a default of 2 (Monsieur removed it); erasing the browser's key at the opening (a write whose only effect is invisible).

## Consequences

The decision binds the spatial map; its index is in `docs/systemes/carte-spatiale.md`.
