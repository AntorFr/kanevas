# AD-rendu-4 — A portrait is the reference's painted thumbnail of the system (the star's edge on the left, the bodies in a row, the scene « system » of the renderer's decision, AD-149 of the renderer, adopted, composed from the guarded read; no image route, no stored picture. Amended by: it replaces « the map drawn small »

## Status

In force.

## Context

Binds: B-119, AD-carte-2, AD-carte-3, AD-systeme-3.

Prevents: a hidden system leaking through its portrait, a second render path, a thumbnail that does not look like the map.

## Decision

the portrait of a system (panel of E-21, card of a jump point of E-23) is `CarteSysteme` mounted with `portrait` (no controls, no labels but the star's, fixed side) on `lireInterieur` of that hexagon, **under the same guards** (unknown, hidden and foreign hexagon: the same `introuvable`; the card then shows the name and the distance only, E-23 « error » state). A neighbour no Player reads has no jump point to preview (AD-carte-3's `lireSorties`, unchanged). **Routes: no new one.** The portrait reads the existing `GET …/interieur/:q/:r` (`lireInterieur`, unchanged); the distance and the colour of a route come from the existing `GET …/interieur/:q/:r/sorties` (`lireSorties`), whose answer **gains** `distance` (hexagons, the core's metric) and `type_lien` of the route — read under the same guard as the route; nothing is added for a route the reader does not read; a body's illustration is the existing route of AD-carte-2, unchanged; **the illustration of a zone of a system** (ring, cloud, anomaly) has no route: the browser draws it from the formation's lines already in `lireInterieur` (family from its form, veil and lens from its `parametres`, `docs/systemes/carte-spatiale.md`), so it has the guard of the system. Each keeps its `inject` proof (guard, same silence) in the node layer of the proof below. The deep link of a body is an address of the screen (AD-rendu-7), not a route.

*Amended:* the portrait is painted by `CartePortrait.tsx` from the layout of `composerPortrait` (`carte-portrait.ts`, AD-apercus-1); it carries no label at all, the star's included.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
