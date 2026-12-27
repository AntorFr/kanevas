# AD-123 — The play status is a charge of the sheet

Status: in force.

## Context

Every adventure has a play status the table reads: a campaign being played is not one that is finished.

## Decision

1. `fiches.charge = {v: 1, statut}` with `statut` among `en_preparation`, `prete`, `en_cours`, `terminee`, validated by the type's schema at creation (default `en_preparation`), at change and at import; the base checks JSON only.
2. One route changes it: `PATCH /api/univers/:id/fiches/:fid {statut}`, GM outside player mode. 400 on another type or value, 403 for a player who reads the sheet or the GM in player mode, 404 for one who reads nothing. The value is written whole, with no version: the last write wins.
3. Whoever reads the sheet reads the status (the badge is public, like PJ/PNJ). `GET …/fiches?statut=` filters by `json_extract`; it answers 400 « Le statut nécessite le type aventure et une valeur valide. » without `type=aventure` or with an unknown value; only the screen's address ignores an unknown value.
4. One vocabulary of four statuses for every adventure: « En préparation », « Prête », « En cours », « Terminée ».

## Rejected options

- A status column on `fiches`: every other type would carry it empty.
- A status per sub-type (« Jouée » for a scenario, « Active » for a campaign): two enumerations to validate, filter and import for one notion; a campaign « En cours » for months and a scenario « En cours » for an evening are the same state at another scale.
- Three statuses only (« préparation », « prête », « jouée »): E-3 and the players need « En cours » to tell the campaign being played from the ones done. Reopened if « En cours » on a campaign proves useless.
- A status on the sections: the status is the adventure's.

## Consequences

Binds E-8, E-9, E-17, E-3, the import (`statut` of `PUT /fiches/:cle`) and B-59.
