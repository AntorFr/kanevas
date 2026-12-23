# AD-battlemap-assistant-8 — Stub (AD-78)

## Status

In force.

## Context

Decision of the battlemap tool about the assistant tools and skills of the battle map. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

The stub transport script gets three rules, calling the real catalogue tools: (a) a message with « direction » and « artistique » → `bm_competence`, `bm_lire_direction`, `bm_ecrire_direction` with a fixed text; (b) a message with a number and « décors » (or « assets ») → `bm_lire_direction`, `bm_lancer_lot` with that many lines (≤ 20) named from the seeded library's vocabulary, categories `decor`, 1 × 1 / 2 × 1; (c) a message with « Compose » / « carte » and `N×M` → `bm_lister_assets`, `bm_competence`, `bm_creer_carte`, `bm_appliquer_commandes` (rooms read from « avec X et Y »: one rectangle of walls and a floor per room, side by side, an asset of the library chosen by the room word in its name or tags; a word with no asset is named in the answer and its room is built without it), `bm_lire_carte`. The stub seed (the library's starter PNGs, eleven with « Caisses ») holds an asset carrying « réserve » (« Caisses », tag « réserve ») and none carrying « cuisine », so the stub prompt exercises the missing-asset answer for exactly one word. A fourth input, anything else, keeps the existing stub answers.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
