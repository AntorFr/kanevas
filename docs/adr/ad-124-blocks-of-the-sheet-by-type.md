# AD-124 — Blocks of the sheet, by type

Status: in force.

## Context

An adventure needs a preparation list and a list of reports on its sheet. A campaign's tasks are not a section's.

## Decision

1. Beside the section blocks (registry `fiche/registre.ts`, per section, every type), E-9 has a registry of sheet blocks. Each declares the types it serves, the roles and a rank; they render between the header lines and the sections.
2. The adventure has two: « Préparation » (GM, hidden in player mode) and « Comptes-rendus » (every member, with « Nouveau compte-rendu »). The « Contient » block lists the children.
3. The preparation tasks hang on the sheet (`taches_preparation.fiche_id`, `ON DELETE CASCADE`); the routes are under `/api/univers/:id/fiches/:fid/taches`; the guard is AD-47.
4. A report names its adventure in `charge.campagne_id` (campaign or scenario). It shows that adventure (the « Campagne » line of E-9, the column of E-13) only to a reader who reads it, never its title otherwise.
5. The deletion bilan of an adventure (AD-119) counts its tasks, its scenarios sent to the root and the reports left without adventure.

## Rejected options

- A section block for the follow-up: tasks belong to the sheet.
- A page « E-6 » for adventures: one sheet screen, or the type is not a sheet.
- A foreign key from the report's charge: it is JSON, and a dangling report is wanted (« Aventure supprimée »), as a report survives its author.

## Consequences

Amends AD-46. Binds `frontend/src/ecrans/fiche/`, the preparation and reports services and B-60.
