# AD-carte-3 — The map is the core's: the browser draws from the answer of `lireInterieur`, filters nothing

## Status

In force.

## Context

Binds: AD-139, AD-141, B-88.

Prevents: a client rule of visibility, a second geometry.

## Decision

`frontend/src/outils/swn/galaxie/CarteSysteme.tsx`, mounted by `Systeme.tsx` above the lists. It receives the interior as `lireInterieur` returned it (already guarded) and draws it with the core's `orbite_heure_vers_plan` (AD-143) on a `<canvas>`; the thumbnails are `dessiner_astre` called in the browser by the same artifact at the side its drawn size needs (the size of the body, the same at every zoom since AD-echelle-1; rounded up to 32, 64, 96, 128… px, one sprite cached per `(cle, cote)`), shown **blurred** first (the same function at 16 px, scaled and smoothed) and **sharp** after a 160 ms fade; a body is never a flat disc, not even while loading (the blurred version is drawn the moment the core is loaded). The orbits are regularly spaced rings (`orbite` → radius by the core's scale), the hours are twelve ticks (12 at the top, 3 at the right), both behind the checkboxes « orbites » and « heures » (default: both on; the choice is kept in the component, not stored). Companions sit at their orbit and hour around the star; moons in a small orbit around their planet; the zones are drawn as a ring or a cloud of points from `formations.parametres`. The transition circle has the radius `transition` of the answer; the **exits** are one mark per neighbouring system at its hour on that circle, from the routes **the interior answer already carries filtered** — they come from a **second read of the tool**, `lireSorties(db, acteur, universId, galaxieId, q, r)` (`services/swn/sorties.ts`, route `…/interieur/:q/:r/sorties`): it opens with the guards of `lireInterieur` (system not readable → the same `introuvable`), then returns `[{q, r, heure, nom|null}]` for the routes of the galaxy that the reader reads (public, or any for the GM outside Player mode) towards a neighbouring system the reader reads — the very rule of E-21, composed from its read of routes, never recomputed; `heure` is the neighbour's direction (a pure function of the core, `heure_vers_voisin`, derived from `plan` of AD-143). A private route or a hidden neighbour yields **no entry**: no gap, no count. `lireInterieur` is not changed. A click on an exit navigates to that system's address. Pan by dragging, zoom by wheel / pinch / the buttons « + » and « − » (`BoutonIcone`); `prefers-reduced-motion` turns zoom animation and the fade off. A very high orbit extends the extent; « Recentrer » fits it again. Reading order and focus: every body is a keyboard target (Tab in the order of the list, Enter opens its panel, `aria-label` = name or « Astre sans nom », type, place), the canvas has `role="application"` and points to the list, which stays below as the text alternative. *Amended by AD-echelle-1: the regular rings are replaced by one ring per body, at its own orbit.*

## Consequences

The rule is written in the page of the spatial map that cites this decision.
