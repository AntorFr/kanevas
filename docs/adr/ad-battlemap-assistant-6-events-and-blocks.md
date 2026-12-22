# AD-battlemap-assistant-6 — Events and blocks (AD-76)

## Status

In force.

## Context

Decision of the battlemap tool about the assistant tools and skills of the battle map. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

Three event types join the registry: `direction_ecrite` (`{versionPrecedente}`), `lot_prepare` (`{lignes}`), `carte_composee` (`{carteId, titre}`; emitted by `bm_creer_carte`, completed by the last `bm_appliquer_commandes` of the answer through the orchestration's own merge of events of the same map, so a composed map gives **one** block, not one per batch). Blocks, in `assistant/blocs/`: « Direction artistique modifiée » + « Ouvrir » (E-26), « Lot préparé : N assets » + « Ouvrir » (E-27), « Carte « X » composée » + « Ouvrir » (E-28). Links go through `adresse.ts`. The assistant block does not offer « Annuler »: it lives on E-26 (one place, one state).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
