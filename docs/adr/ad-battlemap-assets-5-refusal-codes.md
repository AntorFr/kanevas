# AD-battlemap-assets-5 — Refusal codes

## Status

In force.

## Context

Decision of the battlemap tool about the asset library and the art direction. The rule it sets is stated in `docs/systemes/battlemap/assets.md`; this record keeps the detail and the options that were rejected.

## Decision

A write of the library or the direction by a non-GM answers `introuvable` (the write surface does not exist for a player, as for E-19); by a GM in Player mode, `refuse`. The direction is unreadable by a non-GM and by a GM in Player mode: `introuvable`. `GET assets/fichiers-disponibles` is for the GM outside Player mode only (non-GM `introuvable`, GM in Player mode `refuse`); it lists images with their visibility, so a GM-only file is never offered to anyone else. Further routes: `GET assets/fichiers-disponibles` (images of the library backing no asset), `POST direction/images/depuis-fichier`, `PATCH direction/images/:fid` (caption). `bibliotheque_pleine` (conflit) is the code of the 5 001st asset.

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
