# AD-elements-1 — An element is read and written through the same guards as a body, plus its own `secret`; the body's removal, the anchoring and the import go through one writer

## Status

In force.

## Context

Binds: B-96, AD-141, AD-144, AD-145, AD-150, `lireInterieur`, the sheet block, the import API.

Prevents: a hidden element leaking through the map, the list, a sheet block, a count or an import report; an element orphaned by the removal of its body; two writers of `swn_elements`.

## Decision

[`kanevas-carte-spatiale-elements`] (1) migration `swn_elements` as in `docs/systemes/carte-spatiale.md` (next free number when the slice merges, AD-51); only `services/swn/ecriture-elements.ts` writes it, and it follows the shape of `ecriture-systeme.ts` (`BEGIN IMMEDIATE`, guard, anchoring of a drawn system, gesture, `apresEcriture`): `ajouterElement`, `modifierElement`, `deplacerElement`, `retirerElement`, `reserverElement` (the `secret` switch), `lierElement`/`delierElement` (the link, same rule as `lierAstre`). (2) Reading: `lireInterieur` returns the elements after the bodies; the condition "the reader sees it" is **one predicate**, in `lisibilite.ts` (system readable by `systemeLisible` and (`secret` false or GM outside Player mode)), in three forms: `sqlElementLisible` for lists and the sheet block, `elementLisibleAuNiveau(niveau, ligne)` for rows already read (the map), `elementLisible(db, acteur, elementId)` for one id; the map, the list, the exits, the sheet block `presenceDeFiche` and the illustration route never state it twice, and a scan test fails if `swn_elements.secret` is read elsewhere than `lisibilite.ts` and `ecriture-elements.ts` (the writes and the import's comparison, GM level). A hidden element answers `introuvable` by id, like an unknown one; no count of elements is ever returned to a Player. (3) The link of an element is read under both guards (AD-144): a hidden element or an unreadable sheet shows no link and no block line. (4) Removing a body removes its elements (foreign key `ON DELETE CASCADE`); the removal dialog counts them for the GM only (`elementsDuCorps` in the removal preview, counting hidden ones too), and `retirerAstre` of `-edition` is not re-written: the count is added to the data its dialog reads. (5) Placing an element on a body copies no place: `orbite` and `heure` are null and the position is derived from the body at each read, so moving the body moves the element; an element never sits on another element (the schema has no such column). (6) The import nature `elements` of AD-145 is added to the machinery of `-atlas` (`appliquerAtlas`): keyed by `cle`, idempotent (`version_importee`), a body is designated by its `cle` (`sur`), the system is anchored by the same call as any write; an element on an unknown body or system is refused with the path of the field and counted in the batch.

## Rejected options

a `secret` per body inherited by elements — AD-150; storing the element's world position — it would go stale when the body moves; a second import path — AD-145.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
