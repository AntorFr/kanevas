# AD-sons-2 — Bytes and digest: one file per SHA-256

## Status

In force.

## Context

Concerns B-123, B-135.

Where it lives: `services/stockage.ts` (`ecrireFlux` already computes the digest), `services/sons.ts`, `sons_octets`.

## Decision

A sound's bytes are written only through `stockage.ts` (tmp/ then rename, AD-7); the digest decides: an existing `sons_octets` row is reused and the new temporary file dropped. The reply `son_existant` (409, with the key) is given **only** when the identical sound is visible to the account (invariant 6); otherwise the new sound silently shares the bytes. The type is sniffed from the bytes (AD-66 style, audio signatures: mp3, ogg, flac, wav, m4a), never trusted. One size limit for every file: `reglages_instance.fichiers_max_mo` replaces `fond_carte_max_mo` (same value kept by the migration), read in `config` only; sounds, the media library and map backgrounds all use it. **Replacing the file of a sound** (`PUT …/sons/:cle/fichier`, any GM who sees the sound, invariant 2; carries the `version` of the common part, `son_modifie`): the new bytes follow the same path (digest, sniffing, limit, measures run again); the sound keeps its name, key, tags, library parts and places in sections, `octets_id` changes, `version` moves, « listened » goes back to false (the content is not the one heard); the same digest is answered `200` with `inchange: true`; no `son_existant` (it is a replacement, not a creation). The former `sons_octets` row stays until the purge, which lists the files no sound refers to any more (AD-sons-6).

## Rejected options

A limit per kind (B-135); trusting the extension; a 409 that reveals a private sound; erasing the former file at replacement (a mistaken replacement would lose it; the owner decides at the purge).

## Consequences

See the rules above.
