# AD-carte-2 — The illustration route is one read under the system's guard; the render is off the request thread

## Status

In force.

## Context

Binds: AD-142, AD-150, AD-systeme-3.

Prevents: a hidden system leaking through its picture, an unbounded render, an unbounded queue or cache, a blocked event loop.

## Decision

`GET /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/astres/:cle/illustration?cote=N` (guarded scope of the tool, same `garde('swn/galaxie')` and `lire` wrapper as the interior). `src/services/swn/illustration.ts`, `illustrationAstre(db, acteur, universId, galaxieId, q, r, cle, cote)`: it calls `lireInterieur` (the guards of AD-systeme-3 are not rewritten here) and finds the body by `cle`; **unknown hexagon, hidden system, unknown `cle` and non-integer `q`/`r` answer the same `introuvable` with the same body**; a `cote` that is not an integer in [64, 2048] is `invalide` (`champ: 'cote'`). It then asks the render of `(aspect, cote, VERSION_RENDU)`: cache file `<db dir>/cache/astres/<hash>.webp` (hash of version, canonical aspect, side; never in the media library, `stockage.ts` writes it by tmp then rename like the other volume files), else a **worker thread** loads the Wasm core and renders, **two renders at a time** (`RENDUS_SIMULTANES`; a queue: the third waits), at most `ATTENTE_MAX` = 32 waiting — past it a new distinct render answers `indisponible` at once, so that a reader cannot pile up work — then encodes to WebP and stores; after a write the cache keeps its `CACHE_MAX` = 2 000 most recent pictures (`elaguerCache` removes the oldest), so that a reader cannot fill the volume by varying `cote`, `angle` and `lumiere`. The answer is the image with `Cache-Control: private, no-cache` and an `ETag` equal to the hash (the browser revalidates, a `304` costs nothing; a changed aspect gives another hash). A render that fails (worker crash, encode error) answers `indisponible` (503, a fixed message, no cause) and leaves no half file. `cache/astres/` is emptied of `*.tmp` at startup and may be deleted at any time (a derived cache). At this slice the guard is the system's alone: `swn_elements` does not exist and **no body has a secret** (AD-150).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
