# AD-46 — Preparation tasks: a dedicated table, a closed set of categories

Status: in force (the table hangs on the adventure's sheet, AD-124).

## Context

A GM keeps a to-do list per adventure: monsters, NPCs, maps, sequences, other.

## Decision

Preparation tasks live in the table `taches_preparation`, attached to an adventure sheet (`fiche_id`, deleted with it), with a closed set of five categories (`monstres`, `pnj`, `cartes`, `deroulements`, `autre`), a label of 1 to 200 characters and a done flag. A task is never deleted: ticking moves it out of the open list.

## Rejected options

Tasks as sections or as free text of the sheet: a task is ticked and counted, a section is not.

## Consequences

The guard is AD-47. The block « Préparation » of E-9 and the E-3 block read the table through `services/preparation.ts`.
