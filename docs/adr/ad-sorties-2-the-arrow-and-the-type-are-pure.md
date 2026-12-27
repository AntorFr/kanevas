# AD-sorties-2 — The arrow and the type are pure functions of the browser

## Status

In force.

## Context

Binds: AD-rendu-1, AD-rendu-6, AD-carte-4.

Prevents: two arrows hiding each other, a colour decided in a component, a route type compared by hand in two screens.

## Decision

`pointsDeSaut(sorties, rayonPx, ecartPx)` (the caller passes `ECART_FLECHE_PX`, 16) in `carte-geometrie.ts` (AD-rendu-1) returns, for each exit sorted by `heure` then `(q, r)`, its **cap** (radians, 0 at 12 h, clockwise: `heure / 12 · 2π`, the true bearing) and its **place** `(x, y)` on the circle of radius `rayonPx` relative to the star (12 h at the top, `y` down); two places closer than `ecartPx` (16 px) along the circle are pushed apart symmetrically by the smallest angle that restores the gap (a chain of three is pushed as one group), the cap untouched. `libelleDistance(n)` gives « 1 case » / « n cases ». `typeDeRoute(type_lien)` in `frontend/src/outils/swn/galaxie/type-route.ts` returns `'public' | 'private' | 'pirate' | 'autre'` from the text trimmed, case-folded and stripped of accents (`public`, `publique` → public; `private`, `privee`, `privé` → private; `pirate` → pirate; empty, `null` or any other text → autre); `-zones-routes` is reused by the galaxy (`Carte.tsx`, AD-zonesroutes-3), as `CarteSysteme.tsx` does. Sizes in pixels (`ECART_FLECHE_PX = 16`, arrow 14 × 12) never depend on the zoom: only `ECART_FLECHE_PX` lives in carte-geometrie.ts; `RAYON_FLECHE` (9, the obstacle disc of an arrow, from its 14 × 12 drawing) lives in CarteSysteme.tsx. The label of an exit is a `CorpsEtiquette` with `entier: true` in `etiquettes.ts`: `placerEtiquettes` places it whole or drops it, never shortens it; the arrows (discs of `RAYON_FLECHE`) are obstacles of the other labels. The fit of the view is the reference's (`ajusteReference`, `ciel-systeme.ts`): the transition and a little past it (`rayonOrbite(T + 1,05)`) in the width less 160 reference px and the height less 150 (the toolbar and the names of the jump points); the hour marks sit past the transition (`reperesReference`, AD-ciel-3).

## Rejected options

the arrow's cap taken from the displaced place (the arrow would lie about the direction); matching the type against a list stored in the database (T-4: « no list »).

*Amended:* each exit is a whirl at its neighbour's exact hour (`pointsDeSaut` is called with a gap of 0: nothing is pushed apart), with an arrow and the neighbour's name and distance drawn as SVG text in `CarteSysteme.tsx`; the names are not labels of `placerEtiquettes` and are neither shortened nor dropped.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
