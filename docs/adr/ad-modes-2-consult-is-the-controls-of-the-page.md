# AD-modes-2 — Consult is the controls of the page moved into the map; hover and « choose a system » are view state

## Status

In force.

## Context

Binds: B-121, B-118, CS-32, CS-33, CS-34, CS-35, CG-6, CG-20, CG-23.

Prevents: two copies of a control (header and map), a hover that reads data, a zone choice that writes a zone.

## Decision

the header of E-21 and E-23 keeps the title and nothing that acts on the map; the controls of the Consult mode sit in the top-left place under the switch (AD-pleinecran-2): search (recentres on the system chosen; the existing `ChampSysteme`), « Noms » / « Orbites » (E-23) / « Heures » (E-23) / « Routes » toggles (`aria-pressed`), « Zones » (E-21: three values `toutes`, `aucune`, `defaut`, the last drawing the zones whose `affichage_defaut` is set — read from the galaxy read, B-118 — and the Player reading the same default), « Recentrer » (top right, AD-pleinecran-2). Hover (pointer only, never touch): the hexagon under the pointer is lit and the bottom-left status line reads « <q> · <r> » then the name of the system when there is one (E-21), « Orbite <n> · <h> h » and the body's name when there is one (E-23); the text comes from what the reader already holds (the guarded read), a hidden system is never named. On E-21, choosing a system in Consult draws **only the routes that touch it**; choosing nothing, or switching the « Routes » toggle off, restores or hides them all; the route list in the panel is unchanged. Nothing of this is written anywhere but the memory of AD-modes-1.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
