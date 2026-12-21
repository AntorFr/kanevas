# AD-galaxie-systemes-2 — `GET …/blocs` carries the drawn star as a tuple of four; the cache keeps the same key

## Status

In force.

## Context

Binds: AD-rendu-9, AD-etoiles-6, G-4.

## Decision

`tirerEtoiles` returns `[q, r, taille, lettre]` per star (the core's `Etoile` already holds them), `cache-blocs.ts` stores and copies these tuples (the key does not change: same inputs, same star), `BlocGenere.generes` is `[q, r, taille, classe][]` with `taille` on the scale of a defined system; `lireBlocs` filters defined and hidden hexagons as today. A defined system of the answer (`SystemeVue`) gains `classe` (a letter, absent when the system has none), `taille` as a number and `couleur` (null or `#rrggbb`), under the guard of the system (`systemesLisibles`); `GET …/systemes/:cle` gains the same three as stored. A hidden system gives none of it, as it gives nothing today.

## Rejected options

a second route for the stars (the answer is the one of the rectangle); computing `classe` in the browser from the letter.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
