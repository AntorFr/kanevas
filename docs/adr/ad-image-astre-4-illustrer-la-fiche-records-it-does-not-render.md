# AD-image-astre-4 — « Illustrer la fiche » records, it does not render; the cache stays AD-142's

## Status

In force.

## Context

Binds: AD-142, AD-carte-2, AD-liens-4 (amended).

Prevents: a render on the write path, a second cache, an image that does not change with the body.

## Decision

`POST …/astres/:cle/illustrer-fiche` keeps its address, guard and refusals (GM outside Player mode, bodies only, `non_liee` when `fiche` is null after `lireInterieur`), takes no body any more (`cote` is ignored if sent), and calls `poserIllustrationVivante(db, acteur, ficheId, 'swn/galaxie', String(astre.id))` inside `ecrire` (the history line is the sheet's header line, AD-147). It renders nothing and writes nothing in `fichiers` nor on the volume; the answer is `{ficheId, titre}`. On the sheet, the image is the illustration route's answer: its cache file is the hash of every input of the picture (AD-142 amended by `carte-allure`), its `ETag` that hash and its `Cache-Control: private, no-cache` — so a changed aspect, type, size, mother or rendering version is another picture at the next display, and an unchanged body is a `304`. That is the « cache per version of the body »: no new cache, no new column. The route stays the guard of the bytes (`introuvable` for a hidden system: an address copied by a Player whose system was hidden meanwhile answers like an unknown one).

## Consequences

The decision binds the spatial map; its index is in `docs/systemes/carte-spatiale.md`.
