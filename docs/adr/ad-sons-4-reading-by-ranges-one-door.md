# AD-sons-4 — Reading by ranges, one door

## Status

In force.

## Context

Concerns B-139, AD-66, AD-7.

Where it lives: `routes/sons.ts`, `services/sons.ts` (`ouvrirSon`).

## Decision

(the global library's `GET /api/sons/:cle/fichier` and `GET /api/v1/sons/:cle/fichier` are the same door: same `Range`/206/416, `ETag` and streaming; the right is invariant 3 of `docs/systemes/sons.md`, a GM of a library and a sound not private to others, `introuvable` byte for byte otherwise): `GET /api/univers/:id/sons/:cle/fichier` (session) and `GET /api/v1/univers/:id/sons/:cle/fichier` (token), and their twins `GET /api/systemes/:sid/sons/:cle/fichier` and `GET /api/v1/systemes/:sid/sons/:cle/fichier` (AD-155, by id), answer `206` to a `Range` header (and `Accept-Ranges: bytes`, `Content-Length`, `Content-Type` from the sniffed type), `200` without it, `416` out of bounds; the right is invariant 1 of the library read at that universe, `introuvable` for anyone else, byte for byte the same body as an unknown key. A hidden or removed sound is never served by its digest. The file is read through `stockage.ts` with a stream bounded by the range; no response buffers a whole 30-minute file. Cache headers: `private`, validated by the digest as `ETag`.

## Rejected options

A signed public URL (it outlives the right); serving the disk path; one door per prefix (the guard of AD-jetons-1 serves both).

## Consequences

Proof: `inject` with `Range: bytes=0-1023` returns 206 and 1024 bytes; a player on a GM-only sound gets the 404 of an unknown key.
