# AD-battlemap-assistant-3 — Art direction: one step back, with the author kept

## Status

In force.

## Context

Decision of the battlemap tool about the assistant tools and skills of the battle map. The rule it sets is stated in `docs/systemes/battlemap/editeur.md`; this record keeps the detail and the options that were rejected.

## Decision

`bm_direction` has `source` (`mj` \| `assistant`, default `mj`; one migration, next number at merge, AD-51). `ecrireDirection` takes an `origine`; the assistant's call sets `texte_precedent` to the replaced text and `source = 'assistant'`; the GM's « Enregistrer » sets `source = 'mj'` and also keeps `texte_precedent`. `annulerDirection(db, universId, compteId, version)` (GM, outside Player mode; stale version → `conflit`/`version`) puts `texte_precedent` back as `texte`, empties `texte_precedent`, sets `source = 'mj'` and raises `version`: one step, no redo. The banner of E-26 is shown when `source = 'assistant'` and `texte_precedent` is not null — read from the server, so it survives a reload and the thread's loss (AD-28). The write is refused when the version read is stale (« Le texte a changé depuis que vous l'avez lu. Relisez-le. », as a section, AD-48) and when over the ceiling (« Le texte est limité à 5 000 caractères. »). Route: `POST …/battlemap/direction/annuler` (guarded scope; non-GM `introuvable`, GM in Player mode `refuse`).

## Consequences

Code and screens follow this rule; a change of it is a new decision that supersedes this one, not an edit of this file.
