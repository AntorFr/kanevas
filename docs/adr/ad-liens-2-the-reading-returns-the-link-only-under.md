# AD-liens-2 — The reading returns the link only under both guards, as `{id, titre}`; the raw `fiche_id` never leaves

## Status

In force.

## Context

Binds: AD-144, AD-64, AD-systeme-3.

Prevents: the title or the existence of a hidden sheet leaking through the map, the list, the illustration route or an assistant tool.

## Decision

`lireInterieur` gives each body and zone `fiche: {id, titre} | null`, resolved by **one** query for the whole system with `sqlFicheLisible(role, acteur, …)` (`droits.ts`, the rule of `chargeDeCible` / `lireRelations`): the GM outside Player mode reads every sheet, a Player — and the GM in Player mode — only the sheets with a readable section. A sheet she cannot read is `fiche: null`, indistinguishable from an unlinked body: no flag, no count, no « fiche privée ». The panel and the text list show the title as a link to the sheet's address (E-2) when `fiche` is not null. The sheet's `type` is not returned (nothing needs it). The sheet's own title is read at each reading (a rename shows at once).

## Consequences

The rule is written in the page of the spatial map that cites this decision.
