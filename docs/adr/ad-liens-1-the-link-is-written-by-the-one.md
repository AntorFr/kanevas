# AD-liens-1 — The link is written by the one writer of the system, in the same transaction and with the same tokens

## Status

In force.

## Context

Binds: AD-edition-1, AD-edition-2, AD-144, B-92.

Prevents: a second writer of `swn_astres` / `swn_formations`, a link written without the anchoring, a link to a sheet of another universe.

## Decision

`ecriture-systeme.ts` gains `lierAstre`, `lierZone` (`{ficheId, version, versionSysteme}`) and `delierAstre`, `delierZone`; each runs as the others do (`BEGIN IMMEDIATE`, guard, anchoring if the system is drawn, gesture, `apresEcriture`); no other file writes `fiche_id` of these tables (the source-scan test of AD-edition-5 already forbids it; the import of `-atlas` will go through these functions). `ficheId` must be a sheet of the same universe: otherwise `fiche_inconnue` (invalide, `champ: 'ficheId'`), the same code for an unknown id, a sheet of another universe and a sheet deleted meanwhile — the GM reads every sheet, so there is no « hidden » case to hide. Linking a body already linked replaces the link (one gesture, « Changer la fiche liée… »); a sheet may carry several bodies. Zones link like bodies; a star, a moon and a comet are bodies. Routes (same scope and `lire` wrapper as AD-edition-5): `PUT …/astres/:cle/fiche` and `PUT …/zones/:cle/fiche` (`{ficheId, version, versionSysteme}`), `DELETE …/astres/:cle/fiche` and `DELETE …/zones/:cle/fiche` (`version` in the query); every one answers the system as `lireInterieur` would now, `etat: 'defini'`, like the other writes.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
