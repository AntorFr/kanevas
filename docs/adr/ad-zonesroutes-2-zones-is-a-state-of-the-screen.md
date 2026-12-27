# AD-zonesroutes-2 — « Zones » is a state of the screen, kept by the browser, applied to the drawing only

## Status

In force.

## Context

Binds: B-118, AD-rendu-2, AD-rendu-7.

Prevents: a choice stored in a datum of the game, a filter that hides a route from its list, a selected zone that vanishes under the reader's hand.

## Decision

the choice is `toutes|aucune|defaut` (default `defaut`), held in the browser's memory of the map (`kanevas.carte`, AD-modes-1), never in the address (`?zones=` was dropped by `-modes`); the pure `zonesAffichees(zones, choix, selection)` in `frontend/src/outils/swn/galaxie/zones-affichage.ts` returns the keys to draw: `toutes` all, `aucune` none, `defaut` those whose `affichage_defaut` is not `false` (an absent field counts as true) — **plus the selected zone and the zone being drawn or edited in every case** (what the panel and the form talk about stays visible). The component draws exactly that list, tint, outline, name and the click area of the zone; the list of routes, the search, the systems and the route layer read the unfiltered data. The control is a `Segments` (« Par défaut » / « Toutes » / « Aucune ») in the existing galaxy toolbar, for every reader (a Player reads the GM's default through it and never sees the switch); `-modes` moved it into the map's floating controls (Consult mode, AD-modes-2) and into that memory.

*Amended:* on the galaxy map the control is the « Zones ▾ » menu: one box per zone, « MJ seul » beside a secret one, then « Tout », « Rien » and « Par défaut »; a zone ticked or unticked by itself follows its box (`exceptions` of `zonesAffichees`, remembered by the browser).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
