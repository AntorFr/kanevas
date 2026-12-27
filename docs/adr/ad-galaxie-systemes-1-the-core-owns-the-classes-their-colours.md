# AD-galaxie-systemes-1 — The core owns the classes, their colours and the draw from a key; the browser and the services keep no list

## Status

In force.

## Context

Binds: B-117, AD-rendu-2, AD-rendu-9, AD-139, AD-131.

Prevents: a class table copied in the browser and in the writers, a drawn star that does not look like its anchored twin, a default class for every system.

## Decision

the `generation` module of the core gains `classes_etoile()` (JSON: letter, label, colour; `M K G F A B V`) and `classe_de_cle(cle, taille)` (`docs/systemes/carte-spatiale.md`, « Conversion table »), exported to Wasm and bound in `src/wasm/coeur.ts` and `frontend/src/wasm/coeur.ts`; the writers validate `classe` against that list and, when it is null, store null (the draw happens at read, never stored); the star a system is drawn with is `couleur` if set, else the colour of `classe`, else the colour of `classe_de_cle(cle, taille)`. A drawn star and its anchored row carry the same `taille` on one scale (`(t − 0.65) / 1.45`) and the same class letter, so one function of the browser, `rayonEtoile(taille)` (`carte-geometrie.ts`, a constant range in pixels at a given zoom, no other input), draws both.

## Rejected options

storing the drawn class of a null `classe` (a second truth that drifts when the size moves); a token per class (the colour is data of the core, as a free colour is).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
