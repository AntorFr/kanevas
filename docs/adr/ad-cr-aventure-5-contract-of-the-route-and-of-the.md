# AD-cr-aventure-5 — Contract of the route and of the picker

Status: in force.

## Context

The route and the dialog « Changer d'aventure… » need a stable contract.

## Decision

`PATCH /fiches/:fid {campagne: <adventure sheet id>}`. A target that is unreadable, unknown or not an adventure answers `introuvable`; a sheet that is not a report answers 400 `invalide`; the same adventure answers 200 and writes nothing. The guards of the GM (player, player mode, foreign GM) are those of `changerStatutFiche`. The picker lists with `GET …/fiches?type=aventure` (AD-63, the browser filters nothing; `q` is sent only once typed, an empty `q` being a 400). It is its own flat dialog, not the tree of « Déplacer sous… »; the current adventure is marked and not selectable by the dialog, not removed by a filter.

## Rejected options

The tree view of « Déplacer sous… »: a report always has an adventure, so there is no « Aucun parent » row.

## Consequences

The service tests copy the expected values of `changerStatutFiche`.
