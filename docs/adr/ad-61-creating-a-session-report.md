# AD-61 — Creating a session report is one service function open to any member

Status: in force.

## Context

A session report is written by players as well as by the GM, while creating a sheet is a GM permission.

## Decision

`creerCompteRendu` is a single transaction that writes the sheet (type `compte_rendu`, the adventure in its charge) and one « Compte-rendu » section, readable by the players. A Player creator is the section's author and reads and writes it; a GM creator leaves it with no author. It is the only creation of a sheet that is not a GM's, and only for the `compte_rendu` type. The target must be an adventure of the creator's universe that the creator reads; otherwise the creation fails as for an unknown adventure. Nothing is written if either write fails.

## Rejected options

None recorded.

## Consequences

Closing the section to the players hides the report from the other players, not from its author. Reports are ordered by descending `cree_le`, then descending `id`.
