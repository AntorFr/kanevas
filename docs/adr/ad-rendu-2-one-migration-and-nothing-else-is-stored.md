# AD-rendu-2 — One migration, and nothing else is stored

## Status

In force.

## Context

Binds: B-115, B-118, `docs/systemes/carte-spatiale.md` (« `kanevas-carte-rendu` scope »).

Prevents: a table for a colour, a tint stored twice.

## Decision

`swn_zones.affichage_defaut` (the polygonal zones of the **galaxy** only, E-21; the ring and cloud formations of a system have no such choice; boolean, default 1; the reference's values — belt and pirates shown, Vael'Korr and the Ancients hidden — are set by the GM or replayed by T-9; ****) and `swn_systemes.voile` (`#rrggbb`, null) — **plus, by (B-117), a third column `swn_systemes.classe` (text, nullable) and the change of `taille` (continuous real) and `couleur` (free `#rrggbb`, nullable) in the same migration, which rebuilds the table**; the old values map to fixed, tested ones — the migration takes its number when the slice merges (AD-51); the writers are the existing ones (`ecriture-systeme.ts` for `voile`, `classe`, `taille` and `couleur`, **through the existing routes `POST …/systemes` and `PATCH …/systemes/:cle` (T-3), whose body gains `classe`, `taille` as a number and `couleur`, refusals `invalide` with the `champ`, and through the atlas import; the former names and sizes stay accepted as aliases (`docs/systemes/carte-spatiale.md`)**; the writer of `swn_zones` that serves T-5 and T-9 for `affichage_defaut`; the source-scan tests of AD-masquer-1 and AD-edition-1 stay green and gain the new column). **Who writes, through which door:** `affichage_defaut` by the existing zone routes of the galaxy (`POST galaxies/:gid/zones` and `PATCH …/zones/:cle`, T-5) **and** by the tool import of T-9 (nature `zones`), whose body gains the optional field, GM guard unchanged (E-21's « Nouvelle zone » dialogue gains one checkbox, `docs/systemes/carte-spatiale.md`); the atlas import (a system's interior) carries no galaxy zone and has no such field; `voile` by the **atlas import only** (no screen, no route of its own: a GM changes it by replaying the atlas). **Who reads:** `affichage_defaut` travels with the zone and is read by whoever reads the zone, a Player included (a drawing default, not a secret: a zone the reader does not read is not sent at all, AD-masquer-1); `voile` travels with the system, readable by whoever reads the system, and is never sent for another. The colour and stroke of a route come from its `type_lien` through a table (AD-rendu-6), never a column; a zone keeps its `couleur`. The choice « all / none / default » of the zones is a state of the screen (address), never stored.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
