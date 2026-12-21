# AD-126 — The assistant creates a sheet, not a campaign

Status: in force.

## Context

The assistant had one tool for a campaign and one for a scenario. Both depended on tables that no longer carry the notion.

## Decision

1. One GM tool `creer_fiche {type, titre, sousType?, parentId?}`, the type among the activated ones except `compte_rendu` (a report has its own creation, AD-61), calls the sheets' creation function (AD-2), then `deplacerFiche` if a parent is given (AD-99). A refusal returns `{ok: false, erreur}` with no event (AD-76); a parent the GM cannot read answers « Introuvable. » and nothing is created.
2. The success event is `fiche_creee`, « Fiche « <titre> » créée », leading to the sheet.
3. `creer_campagne`, `creer_scenario` and `lister_campagnes` do not exist: « list the campaigns » is `chercher` with the type.
4. The assistant's stub answers « crée une campagne « X » » and « crée un scénario « X » dans « Y » » through `creer_fiche`, so the recipes stay playable.

## Rejected options

- Keeping `creer_campagne` as an alias: a second tool doing a subset of the first.
- A tool per type: thirteen tools for one gesture.

## Consequences

Replaces AD-31. Binds `services/assistant/catalogue.ts`, the stub, E-12 and B-62. The tool is absent from a player's catalogue.
