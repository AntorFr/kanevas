# AD-battlemap-api-2 — The guard: the token's tool, then the tool's availability for the account

## Status

In force.

## Context

Decision of the battlemap tool about the battle map by token: the same actions as the screens, reached by a script with an API token. The rule it sets is stated in `docs/systemes/battlemap/api.md`; this record keeps the detail and the options that were rejected.

## Decision

*Ties*: `routes/import.ts` (`porteeOuverte`), `services/outils.ts` (`accessible`). *Rule*: a route declares `config: { portee: 'outil', outil: 'battlemap/assets' \| 'battlemap/generation' \| 'battlemap/cartes' }`; `porteeOuverte` reads `config.outil` when the path has no `:module/:outil` (a one-line extension of the `outil` case: the token must carry that tool, else the usual 401 `jeton_invalide`, K-6, AD-jeton-unique-1). Then the preHandler of the token door answers `reply.callNotFound()` (byte for byte an unregistered path, C-5) when `accessible(db, {compteId}, universId, cle)` is false at this instant: tool disabled in the universe or the system, hidden from the account's role, generation with no image engine (AD-88). The level is the token's lesser-of (AD-144): `lecture` gets 403 `lecture_seule` on anything but GET before any service; `ecriture` is then limited by the account's role as read in `membres` at each request. The art direction and the library are guarded by `battlemap/assets`; the batches by `battlemap/generation`; maps and tables by `battlemap/cartes`. A token carrying several of the three is the cumulable permission of AD-jeton-unique-1.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
