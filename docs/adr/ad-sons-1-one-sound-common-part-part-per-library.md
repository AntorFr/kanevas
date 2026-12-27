# AD-sons-1 — One sound = common part + part per library, on one row of bytes

## Status

In force.

## Context

Concerns B-121 to B-123, B-131.

It prevents: a copy per import (disk and edits diverge); a library modelled as a game system; a sound owned by a universe.

Where it lives: `services/cles.ts` (`tirerCleSon`, `changerCleSon`, `sons_cles_anciennes`), `services/sons.ts` (the one reader/writer of `sons`, `sons_bibliotheques`, `sons_tags_locaux`, `sons_tags`, `sons_categories`, `sons_valeurs`, `sons_octets`, `sections_sons`, a source-scan test fails on any other file), migration 0060 (AD-51), invariant 15 of `docs/systemes/sons.md`.

## Decision

A library is a `univers` row, a system's space included (AD-151), so `sons_bibliotheques (son_id, univers_id)` serves the three levels; the global library is a query, never a table. The common part is read by whoever reads the sound (invariant 1) and written by a GM of any library holding it; the library part only by that library's GMs. `supprimerUnivers` removes its library rows; a sound with no row is an orphan, erased only by the purge (AD-sons-6). **Exception to AD-152, for sounds only**: a GM of a universe reads, in the library of his universe (E-31), the sounds of the attached system's library **whatever their visibility**, « GM only » ones included, and a player reads only the « for the players » ones (invariant 1 of `docs/systemes/sons.md`; one function of `services/sons.ts` decides it, `lectureSysteme` is not used for sounds and AD-152's « players' level » stays true for sheets). He edits their common part (invariant 2) but never their library part, which only the system's GMs write.

## Rejected options

A table per level; a copy of the common part per library (B-122 forbids it); storing « global » as a flag; the system's « GM only » sounds hidden from the GMs of its universes (they could not prepare a scene with them).

## Consequences

Proof: a test that imports into two universes and edits the description (both see it) and the Notes (neither sees the other's).
